import axios from 'axios';
import { DerivativeProduct, ApiResponse } from '@shared/types';
import { ChartSnapshotPayload } from '@shared/snapshot';
import { Ahr999Point, BtcOhlcPoint } from '@shared/bitcoin';

const API_BASE = '/api';

/** 数据请求超时：40s（比后端路由超时 35s 略大，确保能收到后端的 504 响应） */
const DATA_TIMEOUT = 40000;

/** 状态查询超时：3s（轻量请求，快速失败） */
const STATUS_TIMEOUT = 3000;

export interface Ahr999ApiResponse {
  data: Ahr999Point[];
  latestQuote: {
    price: number;
    ahr999: number | null;
    asOf: string;
    source: string;
  };
  stale: boolean;
  dataDate: string;
  updatedAt: string;
  sources: {
    historical: string;
    daily: string;
    timezone: 'UTC';
  };
}

export async function fetchAhr999(refresh = false): Promise<Ahr999ApiResponse> {
  const response = await axios.get<Ahr999ApiResponse>(
    `${API_BASE}/bitcoin/ahr999`,
    { params: refresh ? { refresh: '1' } : undefined, timeout: 40000 },
  );
  return response.data;
}

export interface BitcoinOhlcApiResponse {
  data: BtcOhlcPoint;
  sources: {
    daily: string;
    timezone: 'UTC';
  };
}

export async function fetchBitcoinOhlc(date: string): Promise<BitcoinOhlcApiResponse> {
  const response = await axios.get<BitcoinOhlcApiResponse>(
    `${API_BASE}/bitcoin/ahr999/ohlc`,
    { params: { date }, timeout: DATA_TIMEOUT },
  );
  return response.data;
}

/** 后端数据加载状态 */
export interface LoadingStatus {
  cbbc: 'idle' | 'checking-cache' | 'reading-local' | 'parsing' | 'downloading' | 'done' | 'error';
  warrant: 'idle' | 'checking-cache' | 'reading-local' | 'parsing' | 'downloading' | 'done' | 'error';
  cbbcDetail?: string;
  warrantDetail?: string;
}

/**
 * 获取指定正股的 CBBC 列表
 * @param underlying 正股代码（必填），如 "HSI"、"00700"
 */
export async function fetchCBBCList(underlying: string): Promise<ApiResponse<DerivativeProduct[]>> {
  const response = await axios.get<ApiResponse<DerivativeProduct[]>>(
    `${API_BASE}/cbbc/list`,
    { params: { underlying }, timeout: DATA_TIMEOUT }
  );
  return response.data;
}

/**
 * 获取指定正股的窝轮列表
 * @param underlying 正股代码（必填），如 "HSI"、"00700"
 */
export async function fetchWarrantList(underlying: string): Promise<ApiResponse<DerivativeProduct[]>> {
  const response = await axios.get<ApiResponse<DerivativeProduct[]>>(
    `${API_BASE}/warrant/list`,
    { params: { underlying }, timeout: DATA_TIMEOUT }
  );
  return response.data;
}

/**
 * 获取 CBBC 历史月度数据
 */
export async function fetchCBBCHistory(month: string): Promise<ApiResponse<DerivativeProduct[]>> {
  const response = await axios.get<ApiResponse<DerivativeProduct[]>>(
    `${API_BASE}/cbbc/history/${month.slice(-2)}`,
    { timeout: 60000 }
  );
  return response.data;
}

/**
 * 获取窝轮历史月度数据
 */
export async function fetchWarrantHistory(month: string): Promise<ApiResponse<DerivativeProduct[]>> {
  const response = await axios.get<ApiResponse<DerivativeProduct[]>>(
    `${API_BASE}/warrant/history/${month.slice(-2)}`,
    { timeout: 60000 }
  );
  return response.data;
}

/**
 * 强制下载最新数据
 */
export async function forceDownload(): Promise<{ downloaded: boolean; message: string }> {
  const response = await axios.post<{ downloaded: boolean; message: string }>(
    `${API_BASE}/force-download`,
    {},
    { timeout: 120000 }
  );
  return response.data;
}

/**
 * 获取本地可用的缓存日期列表
 */
export async function fetchCacheDates(): Promise<{ dates: string[] }> {
  const response = await axios.get<{ dates: string[] }>(
    `${API_BASE}/cache-dates`,
    { timeout: 5000 }
  );
  return response.data;
}

/**
 * 获取指定日期的快照数据
 */
export async function fetchSnapshot(date: string): Promise<{ data: DerivativeProduct[]; date: string }> {
  const response = await axios.get<{ data: DerivativeProduct[]; date: string }>(
    `${API_BASE}/snapshot/${date}`,
    { timeout: 30000 }
  );
  return response.data;
}

export interface UnderlyingPricePoint {
  expiryDate: string;
  priceDate: string;
  price: number;
}

export async function fetchUnderlyingPriceAtDates(
  underlying: string,
  dates: string[],
): Promise<{ data: UnderlyingPricePoint[] }> {
  const response = await axios.get<{ data: UnderlyingPricePoint[] }>(
    `${API_BASE}/underlying-price-at-dates`,
    { params: { underlying, dates: dates.join(',') }, timeout: 60000 },
  );
  return response.data;
}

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

export interface HistoricalExpirySyncResult {
  underlying: string;
  recorded: number;
  updated: number;
  skipped: number;
  total: number;
}

export async function syncHistoricalExpiryWarrants(underlying: string): Promise<HistoricalExpirySyncResult> {
  const response = await axios.post<HistoricalExpirySyncResult>(
    `${API_BASE}/historical-expiry-warrants/sync`,
    {},
    { params: { underlying }, timeout: 120000 },
  );
  return response.data;
}

export async function fetchHistoricalExpiryWarrants(underlying: string): Promise<{ underlying: string; data: HistoricalExpiryWarrantRecord[] }> {
  const response = await axios.get<{ underlying: string; data: HistoricalExpiryWarrantRecord[] }>(
    `${API_BASE}/historical-expiry-warrants`,
    { params: { underlying }, timeout: DATA_TIMEOUT },
  );
  return response.data;
}

/**
 * 保存图表快照
 */
export async function saveChartSnapshot(data: {
  chartType: string;
  underlying: string;
  timestamp: string;
  osPctMin: number;
  osPctMax: number;
  data: any[];
  products?: DerivativeProduct[];
}): Promise<{ success: boolean; filename: string }> {
  const response = await axios.post<{ success: boolean; filename: string }>(
    `${API_BASE}/snapshots`,
    data,
    { timeout: 10000 }
  );
  return response.data;
}

/**
 * 获取快照列表
 */
export async function fetchSnapshotList(chartType: string, underlying: string): Promise<{ snapshots: { filename: string; timestamp: string; label: string; snapshotVersion?: number; detailsStatus?: string; productCount?: number }[] }> {
  const response = await axios.get<{ snapshots: { filename: string; timestamp: string; label: string; snapshotVersion?: number; detailsStatus?: string; productCount?: number }[] }>(
    `${API_BASE}/snapshots`,
    { params: { chartType, underlying }, timeout: 5000 }
  );
  return response.data;
}

/**
 * 读取快照数据
 */
export async function fetchSnapshotData<T = ChartSnapshotPayload>(filename: string): Promise<T> {
  const response = await axios.get<T>(`${API_BASE}/snapshots/${filename}`, { timeout: 10000 });
  return response.data;
}

/**
 * 查询后端数据加载状态（前端轮询用于显示进度提示）
 */
export async function fetchLoadingStatus(): Promise<LoadingStatus> {
  const response = await axios.get<LoadingStatus>(
    `${API_BASE}/loading-status`,
    { timeout: STATUS_TIMEOUT }
  );
  return response.data;
}
