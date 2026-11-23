import axios from 'axios';
import fs from 'fs/promises';
import fsSync from 'fs';
import path from 'path';
import { addUtcDays, isIsoDate, utcDateString } from '../../../shared/date';
import {
  Ahr999Point,
  BtcClosePoint,
  BtcOhlcPoint,
  computeAhr999Value,
  computeAhr999Series,
} from '../../../shared/bitcoin';

const HISTORY_DATASET_URL = 'https://ahr999.aix4u.com/datasets/ahr999.csv';
const BINANCE_ENDPOINTS = [
  process.env.BITCOIN_BINANCE_API_BASE_URL || 'https://data-api.binance.vision',
  'https://api.binance.com',
];
const REQUEST_TIMEOUT = 30000;
const RESYNC_LOOKBACK_DAYS = 5;
const MEMORY_CACHE_TTL_MS = 10 * 60 * 1000;

function findProjectRoot(startDir: string): string {
  let current = startDir;
  for (let i = 0; i < 10; i += 1) {
    try {
      const packageJson = JSON.parse(fsSync.readFileSync(path.join(current, 'package.json'), 'utf8'));
      if (packageJson.name === 'hk-derivatives-dashboard') return current;
    } catch { /* keep walking */ }
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return path.resolve(startDir, '..');
}

const PROJECT_ROOT = process.env.PROJECT_ROOT || findProjectRoot(__dirname);
const BITCOIN_DIR = path.join(PROJECT_ROOT, 'data/bitcoin');
const CLOSES_PATH = path.join(BITCOIN_DIR, 'btc-closes.json');
const SERIES_PATH = path.join(BITCOIN_DIR, 'ahr999.json');
const QUOTE_PATH = path.join(BITCOIN_DIR, 'latest-quote.json');
const OHLC_PATH = path.join(BITCOIN_DIR, 'btc-ohlc.json');

export interface BitcoinLatestQuote {
  price: number;
  ahr999: number | null;
  asOf: string;
  source: string;
}

export interface BitcoinAhr999Response {
  data: Ahr999Point[];
  latestQuote: BitcoinLatestQuote;
  stale: boolean;
  dataDate: string;
  updatedAt: string;
  sources: {
    historical: string;
    daily: string;
    timezone: 'UTC';
  };
}

export interface BitcoinOhlcResponse {
  data: BtcOhlcPoint;
  sources: {
    daily: string;
    timezone: 'UTC';
  };
}

export class BitcoinOhlcError extends Error {
  constructor(public statusCode: 400 | 404 | 503, message: string) {
    super(message);
    this.name = 'BitcoinOhlcError';
  }
}

interface MemoryCache {
  response: BitcoinAhr999Response;
  loadedAt: number;
}

let memoryCache: MemoryCache | null = null;
let loadingPromise: Promise<BitcoinAhr999Response> | null = null;

function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"') {
      if (quoted && line[i + 1] === '"') {
        field += '"';
        i += 1;
      } else {
        quoted = !quoted;
      }
    } else if (char === ',' && !quoted) {
      fields.push(field.trim());
      field = '';
    } else {
      field += char;
    }
  }
  fields.push(field.trim());
  return fields;
}

export function parseAhr999Csv(csv: string): BtcClosePoint[] {
  const lines = csv.replace(/^\uFEFF/, '').split(/\r?\n/).filter((line) => line.trim());
  if (lines.length < 2) return [];
  const headers = parseCsvLine(lines[0]).map((header) => header.toLowerCase());
  const dateIndex = headers.indexOf('date');
  const closeIndex = headers.indexOf('close');
  if (dateIndex < 0 || closeIndex < 0) throw new Error('AHR999 CSV 缺少 date/close 列');

  const result: BtcClosePoint[] = [];
  for (const line of lines.slice(1)) {
    const fields = parseCsvLine(line);
    const date = fields[dateIndex];
    const close = Number(fields[closeIndex]);
    if (/^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(close) && close > 0) {
      result.push({ date, close });
    }
  }
  return result;
}

function mergeCloses(...groups: BtcClosePoint[][]): BtcClosePoint[] {
  const merged = new Map<string, BtcClosePoint>();
  for (const group of groups) {
    for (const point of group) merged.set(point.date, point);
  }
  return [...merged.values()].sort((left, right) => left.date.localeCompare(right.date));
}

async function ensureBitcoinDir(): Promise<void> {
  await fs.mkdir(BITCOIN_DIR, { recursive: true });
}

async function readJson<T>(filePath: string): Promise<T | null> {
  try {
    return JSON.parse(await fs.readFile(filePath, 'utf8')) as T;
  } catch (error: any) {
    if (error?.code === 'ENOENT') return null;
    throw error;
  }
}

async function writeJsonAtomic(filePath: string, value: unknown): Promise<void> {
  await ensureBitcoinDir();
  const tempPath = `${filePath}.tmp-${process.pid}-${Date.now()}`;
  await fs.writeFile(tempPath, JSON.stringify(value, null, 2), 'utf8');
  await fs.rename(tempPath, filePath);
}

async function fetchHistorySeed(): Promise<BtcClosePoint[]> {
  const response = await axios.get<string>(HISTORY_DATASET_URL, {
    timeout: REQUEST_TIMEOUT,
    responseType: 'text',
    headers: { Accept: 'text/csv', 'User-Agent': 'hk-derivatives-dashboard/1.0' },
  });
  const points = parseAhr999Csv(response.data);
  if (points.length === 0) throw new Error('AHR999 历史 CSV 没有有效日线数据');
  return points;
}

async function fetchBinanceDailyCloses(startDate: string, endDate: string): Promise<BtcClosePoint[]> {
  if (startDate > endDate) return [];
  const results = new Map<string, BtcClosePoint>();
  let startTime = Date.parse(`${startDate}T00:00:00Z`);
  const endTime = Date.parse(`${endDate}T23:59:59.999Z`);
  let lastError: Error | null = null;

  while (startTime <= endTime) {
    let payload: unknown = null;
    for (const baseUrl of BINANCE_ENDPOINTS) {
      try {
        const response = await axios.get<unknown>(`${baseUrl}/api/v3/klines`, {
          timeout: REQUEST_TIMEOUT,
          params: {
            symbol: 'BTCUSDT',
            interval: '1d',
            limit: 1000,
            startTime,
            endTime,
          },
          headers: { Accept: 'application/json', 'User-Agent': 'hk-derivatives-dashboard/1.0' },
        });
        payload = response.data;
        break;
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
      }
    }

    if (!Array.isArray(payload)) throw lastError || new Error('Binance 日线响应格式无效');
    if (payload.length === 0) break;
    for (const row of payload) {
      if (!Array.isArray(row) || typeof row[0] !== 'number') continue;
      const close = Number(row[4]);
      if (Number.isFinite(close) && close > 0) {
        results.set(utcDateString(new Date(row[0])), { date: utcDateString(new Date(row[0])), close });
      }
    }
    const lastOpenTime = payload[payload.length - 1]?.[0];
    if (typeof lastOpenTime !== 'number' || payload.length < 1000) break;
    startTime = lastOpenTime + 24 * 60 * 60 * 1000;
  }

  return [...results.values()].sort((left, right) => left.date.localeCompare(right.date));
}

async function fetchBinanceSpotPrice(): Promise<number> {
  let lastError: Error | null = null;
  for (const baseUrl of BINANCE_ENDPOINTS) {
    try {
      const response = await axios.get<{ price?: string }>(`${baseUrl}/api/v3/ticker/price`, {
        timeout: REQUEST_TIMEOUT,
        params: { symbol: 'BTCUSDT' },
        headers: { Accept: 'application/json', 'User-Agent': 'hk-derivatives-dashboard/1.0' },
      });
      const price = Number(response.data?.price);
      if (Number.isFinite(price) && price > 0) return price;
      lastError = new Error('Binance ticker price is invalid');
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
    }
  }
  throw lastError || new Error('Binance ticker request failed');
}

async function fetchBinanceDailyOhlc(date: string): Promise<BtcOhlcPoint> {
  const startTime = Date.parse(`${date}T00:00:00Z`);
  const endTime = Date.parse(`${date}T23:59:59.999Z`);
  let lastError: Error | null = null;

  for (const baseUrl of BINANCE_ENDPOINTS) {
    try {
      const response = await axios.get<unknown>(`${baseUrl}/api/v3/klines`, {
        timeout: REQUEST_TIMEOUT,
        params: { symbol: 'BTCUSDT', interval: '1d', limit: 2, startTime, endTime },
        headers: { Accept: 'application/json', 'User-Agent': 'hk-derivatives-dashboard/1.0' },
      });
      if (!Array.isArray(response.data) || response.data.length === 0) {
        throw new Error(`Binance 没有返回 ${date} 的日线数据`);
      }
      const row = response.data.find((item) => Array.isArray(item) && utcDateString(new Date(item[0])) === date) as unknown[] | undefined;
      if (!row) throw new Error(`Binance 没有返回 ${date} 的日线数据`);
      return parseBinanceOhlcRow(date, row);
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
    }
  }
  throw lastError || new Error('Binance OHLC request failed');
}

export function parseBinanceOhlcRow(date: string, row: unknown[]): BtcOhlcPoint {
  const high = Number(row[2]);
  const low = Number(row[3]);
  const close = Number(row[4]);
  if (![high, low, close].every((value) => Number.isFinite(value) && value > 0)) {
    throw new Error(`Binance ${date} OHLC 数据无效`);
  }
  return { date, high, low, close };
}

export async function getBitcoinOhlc(date: string): Promise<BitcoinOhlcResponse> {
  if (!isIsoDate(date)) throw new BitcoinOhlcError(400, '日期格式必须为 YYYY-MM-DD');
  const latestCompleteDate = addUtcDays(utcDateString(), -1);
  if (date > latestCompleteDate) {
    throw new BitcoinOhlcError(400, '只能查询已经完成的 UTC 日线');
  }

  const series = await getAhr999Data();
  const point = series.data.find((item) => item.date === date);
  if (!point) throw new BitcoinOhlcError(404, `日期 ${date} 不在 AHR999 历史数据范围内`);

  const cached = await readJson<BtcOhlcPoint[]>(OHLC_PATH);
  const cachedPoint = Array.isArray(cached) ? cached.find((item) => item.date === date) : null;
  if (cachedPoint && cachedPoint.high > 0 && cachedPoint.low > 0 && cachedPoint.close > 0) {
    return {
      data: cachedPoint,
      sources: { daily: 'Binance BTCUSDT 1d public market data', timezone: 'UTC' },
    };
  }

  try {
    const fetched = await fetchBinanceDailyOhlc(date);
    const merged = new Map<string, BtcOhlcPoint>();
    for (const item of Array.isArray(cached) ? cached : []) merged.set(item.date, item);
    merged.set(date, fetched);
    await writeJsonAtomic(OHLC_PATH, [...merged.values()].sort((left, right) => left.date.localeCompare(right.date)));
    return {
      data: fetched,
      sources: { daily: 'Binance BTCUSDT 1d public market data', timezone: 'UTC' },
    };
  } catch (error) {
    throw new BitcoinOhlcError(503, `无法获取 ${date} 的 Binance 日线高低价: ${(error as Error).message}`);
  }
}

function isCacheFresh(cache: MemoryCache | null): boolean {
  return Boolean(cache && Date.now() - cache.loadedAt < MEMORY_CACHE_TTL_MS);
}

async function refreshAhr999(fetchQuote: boolean): Promise<BitcoinAhr999Response> {
  const latestCompleteDate = addUtcDays(utcDateString(), -1);
  const storedCloses = await readJson<BtcClosePoint[]>(CLOSES_PATH);
  let closes = Array.isArray(storedCloses) ? mergeCloses(storedCloses) : [];
  let stale = false;

  if (closes.length === 0) {
    try {
      closes = mergeCloses(await fetchHistorySeed());
    } catch (error) {
      throw new Error(`AHR999 历史数据初始化失败: ${(error as Error).message}`);
    }
  }

  const latestCachedDate = closes[closes.length - 1]?.date;
  const updateStart = latestCachedDate
    ? addUtcDays(latestCachedDate, -RESYNC_LOOKBACK_DAYS)
    : closes[0]?.date;

  try {
    const daily = await fetchBinanceDailyCloses(updateStart, latestCompleteDate);
    closes = mergeCloses(closes, daily).filter((point) => point.date <= latestCompleteDate);
    await writeJsonAtomic(CLOSES_PATH, closes);
  } catch (error) {
    stale = true;
    // Preserve a successfully downloaded historical seed even when the daily
    // refresh is temporarily unavailable. This keeps the next request on the
    // local-cache fallback path instead of re-downloading the seed.
    closes = closes.filter((point) => point.date <= latestCompleteDate);
    if (closes.length > 0) {
      try {
        await writeJsonAtomic(CLOSES_PATH, closes);
      } catch {
        // The derived series can still be served from memory or SERIES_PATH.
      }
    }
    if (closes.length === 0) throw new Error(`AHR999 日线更新失败: ${(error as Error).message}`);
  }

  const points = computeAhr999Series(closes.filter((point) => point.date <= latestCompleteDate));
  if (points.length === 0) throw new Error('AHR999 没有可用日线数据');
  await writeJsonAtomic(SERIES_PATH, points);

  const cachedQuote = await readJson<BitcoinLatestQuote>(QUOTE_PATH);
  let latestQuote = cachedQuote && Number.isFinite(cachedQuote.price) && cachedQuote.price > 0
    ? cachedQuote
    : null;
  if (fetchQuote) {
    try {
      const price = await fetchBinanceSpotPrice();
      const latestPoint = points[points.length - 1];
      latestQuote = {
        price,
        ahr999: latestPoint.ma200 === null ? null : computeAhr999Value(price, latestPoint.ma200, latestPoint.date),
        asOf: new Date().toISOString(),
        source: 'Binance BTCUSDT spot ticker',
      };
      await writeJsonAtomic(QUOTE_PATH, latestQuote);
    } catch {
      stale = true;
    }
  }

  if (!latestQuote) {
    const latestPoint = points[points.length - 1];
    latestQuote = {
      price: latestPoint.close,
      ahr999: latestPoint.ahr999,
      asOf: `${latestPoint.date}T00:00:00.000Z`,
      source: 'Binance BTCUSDT 1d close fallback',
    };
  }

  return {
    data: points,
    latestQuote,
    stale,
    dataDate: points[points.length - 1].date,
    updatedAt: new Date().toISOString(),
    sources: {
      historical: 'ahr999-dataset (CC BY 4.0)',
      daily: 'Binance BTCUSDT 1d public market data',
      timezone: 'UTC',
    },
  };
}

export async function getAhr999Data(forceRefresh = false): Promise<BitcoinAhr999Response> {
  if (!forceRefresh && isCacheFresh(memoryCache)) return memoryCache!.response;
  if (loadingPromise) return loadingPromise;

  const fetchQuote = forceRefresh || !memoryCache;
  loadingPromise = refreshAhr999(fetchQuote)
    .catch(async (error) => {
      const cachedPoints = await readJson<Ahr999Point[]>(SERIES_PATH);
      if (Array.isArray(cachedPoints) && cachedPoints.length > 0) {
        const cachedQuote = await readJson<BitcoinLatestQuote>(QUOTE_PATH);
        const latestPoint = cachedPoints[cachedPoints.length - 1];
        return {
          data: cachedPoints,
          latestQuote: cachedQuote || {
            price: latestPoint.close,
            ahr999: latestPoint.ahr999,
            asOf: `${latestPoint.date}T00:00:00.000Z`,
            source: 'Binance BTCUSDT 1d close fallback',
          },
          stale: true,
          dataDate: cachedPoints[cachedPoints.length - 1].date,
          updatedAt: new Date().toISOString(),
          sources: {
            historical: 'ahr999-dataset (CC BY 4.0)',
            daily: 'Binance BTCUSDT 1d public market data',
            timezone: 'UTC' as const,
          },
        };
      }
      throw error;
    })
    .then((response) => {
      memoryCache = { response, loadedAt: Date.now() };
      return response;
    })
    .finally(() => {
      loadingPromise = null;
    });

  return loadingPromise;
}

