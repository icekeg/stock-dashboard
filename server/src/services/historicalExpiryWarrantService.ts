import fs from 'fs/promises';
import path from 'path';
import { DerivativeProduct } from '../../../shared/types';
import { parseWarrantCSV } from './csvParser';

export interface HistoricalExpiryWarrantStats {
  callWarrantCount: number;
  putWarrantCount: number;
  callStreetQtyShares: number;
  putStreetQtyShares: number;
  callWarrantWeightedStrike: number;
  putWarrantWeightedStrike: number;
}

export interface HistoricalExpiryWarrantRecord {
  sourceDate: string;
  underlying: string;
  underlyingPrice: number | null;
  products: DerivativeProduct[];
  stats: HistoricalExpiryWarrantStats;
}

interface ManifestEntry {
  sourceFile: string;
  size: number;
  mtimeMs: number;
  status: 'recorded' | 'empty';
}

interface Manifest {
  underlying: string;
  files: Record<string, ManifestEntry>;
}

function findProjectRoot(startDir: string): string {
  let current = startDir;
  for (let i = 0; i < 12; i += 1) {
    try {
      const packageJson = JSON.parse(require('fs').readFileSync(path.join(current, 'package.json'), 'utf8'));
      if (packageJson.name === 'hk-derivatives-dashboard') return current;
    } catch { /* keep walking */ }
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return path.resolve(startDir, '..');
}

// The server is normally started from the server workspace, so process.cwd()
// is not a stable project root. Keep the same root discovery behavior as the
// main server entry point and allow PROJECT_ROOT to override it for tests.
const PROJECT_ROOT = process.env.PROJECT_ROOT || findProjectRoot(__dirname);
const CACHE_DIR = path.join(PROJECT_ROOT, 'data/cache');
const HISTORY_ROOT = path.join(PROJECT_ROOT, 'data/expiry-warrant-history');

function safeUnderlying(value: string): string {
  const normalized = value.trim().toUpperCase();
  if (!/^[A-Z0-9]+$/.test(normalized)) throw new Error('需要有效的 underlying 参数');
  return normalized;
}

function historyDir(underlying: string): string {
  return path.join(HISTORY_ROOT, safeUnderlying(underlying));
}

function recordPath(underlying: string, date: string): string {
  return path.join(historyDir(underlying), `expiry_warrant_${date}.json`);
}

function manifestPath(underlying: string): string {
  return path.join(historyDir(underlying), 'manifest.json');
}

async function readManifest(underlying: string): Promise<Manifest> {
  try {
    return JSON.parse(await fs.readFile(manifestPath(underlying), 'utf8')) as Manifest;
  } catch {
    return { underlying: safeUnderlying(underlying), files: {} };
  }
}

async function writeJsonAtomic(filePath: string, value: unknown): Promise<void> {
  const tempPath = `${filePath}.tmp-${process.pid}`;
  await fs.writeFile(tempPath, JSON.stringify(value, null, 2), 'utf8');
  await fs.rename(tempPath, filePath);
}

export function calculateHistoricalExpiryWarrantStats(products: DerivativeProduct[]): HistoricalExpiryWarrantStats {
  let callWarrantCount = 0;
  let putWarrantCount = 0;
  let callStreetQtyShares = 0;
  let putStreetQtyShares = 0;
  let callStrikeSum = 0;
  let putStrikeSum = 0;
  for (const product of products) {
    const ratio = product.entitlementRatio > 0 ? product.entitlementRatio : 1;
    const shares = product.outstandingQty / ratio;
    if (product.type === 'call') {
      callWarrantCount += 1;
      callStreetQtyShares += shares;
      callStrikeSum += shares * product.strikePrice;
    } else if (product.type === 'put') {
      putWarrantCount += 1;
      putStreetQtyShares += shares;
      putStrikeSum += shares * product.strikePrice;
    }
  }
  return {
    callWarrantCount,
    putWarrantCount,
    callStreetQtyShares,
    putStreetQtyShares,
    callWarrantWeightedStrike: callStreetQtyShares > 0 ? callStrikeSum / callStreetQtyShares : 0,
    putWarrantWeightedStrike: putStreetQtyShares > 0 ? putStrikeSum / putStreetQtyShares : 0,
  };
}

function choosePrice(products: DerivativeProduct[]): number | null {
  const prices = products
    .map(product => product.underlyingPrice)
    .filter((price): price is number => typeof price === 'number' && Number.isFinite(price) && price > 0);
  if (prices.length === 0) return null;
  prices.sort((a, b) => a - b);
  return prices[Math.floor(prices.length / 2)];
}

export interface HistoricalExpirySyncResult {
  underlying: string;
  recorded: number;
  updated: number;
  skipped: number;
  total: number;
}

const syncLocks = new Map<string, Promise<HistoricalExpirySyncResult>>();

async function syncImplementation(underlyingInput: string): Promise<HistoricalExpirySyncResult> {
  const underlying = safeUnderlying(underlyingInput);
  const directory = historyDir(underlying);
  await fs.mkdir(directory, { recursive: true });
  const manifest = await readManifest(underlying);
  const files = (await fs.readdir(CACHE_DIR))
    .filter(file => /^warrant_\d{4}-\d{2}-\d{2}\.csv$/.test(file))
    .sort();
  let recorded = 0;
  let updated = 0;
  let skipped = 0;
  for (const sourceFile of files) {
    const date = sourceFile.slice('warrant_'.length, -'.csv'.length);
    const sourcePath = path.join(CACHE_DIR, sourceFile);
    const stat = await fs.stat(sourcePath);
    const previous = manifest.files[date];
    if (previous && previous.size === stat.size && previous.mtimeMs === stat.mtimeMs) {
      skipped += 1;
      continue;
    }
    const parsed = parseWarrantCSV(await fs.readFile(sourcePath)).products;
    const scoped = parsed.filter(product => product.underlying.toUpperCase() === underlying);
    const expiring = scoped.filter(product => product.maturityDate === date);
    if (expiring.length === 0) {
      manifest.files[date] = { sourceFile, size: stat.size, mtimeMs: stat.mtimeMs, status: 'empty' };
      try { await fs.unlink(recordPath(underlying, date)); } catch { /* no existing record */ }
    } else {
      const record: HistoricalExpiryWarrantRecord = {
        sourceDate: date,
        underlying,
        underlyingPrice: choosePrice(scoped),
        products: expiring,
        stats: calculateHistoricalExpiryWarrantStats(expiring),
      };
      await writeJsonAtomic(recordPath(underlying, date), record);
      manifest.files[date] = { sourceFile, size: stat.size, mtimeMs: stat.mtimeMs, status: 'recorded' };
      if (previous?.status === 'recorded') updated += 1;
      else recorded += 1;
    }
  }
  await writeJsonAtomic(manifestPath(underlying), manifest);
  return { underlying, recorded, updated, skipped, total: Object.values(manifest.files).filter(item => item.status === 'recorded').length };
}

export async function syncHistoricalExpiryWarrants(underlying: string): Promise<HistoricalExpirySyncResult> {
  const key = safeUnderlying(underlying);
  const active = syncLocks.get(key);
  if (active) return active;
  const task = syncImplementation(key).finally(() => { syncLocks.delete(key); });
  syncLocks.set(key, task);
  return task;
}

export async function readHistoricalExpiryWarrants(underlying: string): Promise<HistoricalExpiryWarrantRecord[]> {
  const directory = historyDir(underlying);
  try {
    const files = (await fs.readdir(directory))
      .filter(file => /^expiry_warrant_\d{4}-\d{2}-\d{2}\.json$/.test(file))
      .sort();
    const records: HistoricalExpiryWarrantRecord[] = [];
    for (const file of files) {
      try { records.push(JSON.parse(await fs.readFile(path.join(directory, file), 'utf8')) as HistoricalExpiryWarrantRecord); } catch { /* ignore corrupt record */ }
    }
    return records;
  } catch {
    return [];
  }
}
