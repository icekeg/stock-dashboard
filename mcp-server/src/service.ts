import fs from 'fs/promises';
import fsSync from 'fs';
import path from 'path';
import { hongKongDateString, isIsoDate } from '../../shared/date';
import {
  fetchCBBCList,
  fetchWarrantList,
  forceDownloadCBBC,
  forceDownloadWarrant,
} from '../../server/src/services/hkexService';
import {
  calcCallPriceDistribution,
  calcStrikePriceDistribution,
  calcListingDateDistribution,
} from '../../shared/analytics';
import type { DerivativeProduct } from '../../shared/types';
import { createSnapshotStore } from '../../server/src/services/snapshotStore';

export const CHART_TYPES = ['callprice', 'strikeprice', 'warrantlisting', 'cbbclisting'] as const;
export type ChartType = typeof CHART_TYPES[number];
export type RefreshType = 'all' | 'cbbc' | 'warrant';

export interface ChartRequest {
  underlying: string;
  chartType: ChartType;
  osPctMin?: number;
  osPctMax?: number;
}

export interface SnapshotRequest {
  underlying: string;
  chartTypes?: ChartType[];
  osPctMin?: number;
  osPctMax?: number;
  date?: string;
}

export interface QuerySnapshotRequest {
  underlying: string;
  chartType: ChartType;
  date?: string;
}

function findProjectRoot(startDir: string): string {
  let current = startDir;
  for (let i = 0; i < 8; i++) {
    const packageJsonPath = path.join(current, 'package.json');
    if (fsSync.existsSync(packageJsonPath)) {
      try {
        const pkg = JSON.parse(fsSync.readFileSync(packageJsonPath, 'utf-8'));
        if (pkg.name === 'hk-derivatives-dashboard') return current;
      } catch {
        // ignore malformed package.json and keep walking upward
      }
    }
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return path.resolve(startDir, '..');
}

const PROJECT_ROOT = process.env.PROJECT_ROOT || findProjectRoot(process.cwd());
const SNAPSHOTS_DIR = path.join(PROJECT_ROOT, 'data/snapshots');
const snapshotStore = createSnapshotStore(PROJECT_ROOT);

async function ensureSnapshotsDir(): Promise<void> {
  await fs.mkdir(SNAPSHOTS_DIR, { recursive: true });
}

function todayString(): string {
  return hongKongDateString();
}

function normalizeUnderlying(underlying: string): string {
  return underlying.trim().toUpperCase();
}

function validateUnderlying(underlying: string): string {
  const normalized = normalizeUnderlying(underlying);
  if (!/^[A-Z0-9]+$/.test(normalized)) throw new Error('正股代码格式无效');
  return normalized;
}

function applyFilters(products: DerivativeProduct[], underlying: string, osPctMin = 0, osPctMax = 100): DerivativeProduct[] {
  const target = normalizeUnderlying(underlying);
  return products.filter((p) =>
    normalizeUnderlying(p.underlying) === target &&
    p.outstandingPct >= osPctMin &&
    p.outstandingPct <= osPctMax
  );
}

export async function loadAllData(): Promise<{ products: DerivativeProduct[]; cbbcCount: number; warrantCount: number; stale: boolean; dataDates: { cbbc: string; warrant: string } }> {
  const [cbbc, warrant] = await Promise.all([fetchCBBCList(), fetchWarrantList()]);
  return {
    products: [...cbbc.products, ...warrant.products],
    cbbcCount: cbbc.products.length,
    warrantCount: warrant.products.length,
    stale: cbbc.stale || warrant.stale,
    dataDates: { cbbc: cbbc.date, warrant: warrant.date },
  };
}

export async function refreshData(type: RefreshType = 'all') {
  const timestamp = new Date().toISOString();
  if (type === 'cbbc') {
    const cbbc = await forceDownloadCBBC();
    return { success: true, type, cbbcCount: cbbc.products.length, warrantCount: 0, dataDates: { cbbc: cbbc.date }, timestamp };
  }
  if (type === 'warrant') {
    const warrant = await forceDownloadWarrant();
    return { success: true, type, cbbcCount: 0, warrantCount: warrant.products.length, dataDates: { warrant: warrant.date }, timestamp };
  }
  const [cbbc, warrant] = await Promise.all([forceDownloadCBBC(), forceDownloadWarrant()]);
  return {
    success: true,
    type: 'all' as const,
    cbbcCount: cbbc.products.length,
    warrantCount: warrant.products.length,
    dataDates: { cbbc: cbbc.date, warrant: warrant.date },
    timestamp,
  };
}

export async function getChartData(request: ChartRequest) {
  const osPctMin = request.osPctMin ?? 0;
  const osPctMax = request.osPctMax ?? 100;
  const loaded = await loadAllData();
  const filtered = applyFilters(loaded.products, request.underlying, osPctMin, osPctMax);
  const data = computeChartData(request.chartType, filtered);
  return {
    success: true,
    underlying: normalizeUnderlying(request.underlying),
    chartType: request.chartType,
    filters: { osPctMin, osPctMax },
    productCount: filtered.length,
    stale: loaded.stale,
    dataDates: loaded.dataDates,
    data,
  };
}

export function computeChartData(chartType: ChartType, products: DerivativeProduct[]) {
  switch (chartType) {
    case 'callprice':
      return calcCallPriceDistribution(products);
    case 'strikeprice':
      return calcStrikePriceDistribution(products);
    case 'warrantlisting':
    case 'cbbclisting':
      return calcListingDateDistribution(products);
    default: {
      const neverValue: never = chartType;
      throw new Error(`Unsupported chartType: ${neverValue}`);
    }
  }
}

function snapshotFilename(chartType: ChartType, underlying: string, date: string): string {
  const normalized = validateUnderlying(underlying);
  if (!CHART_TYPES.includes(chartType) || !isIsoDate(date)) throw new Error('快照参数无效');
  return `${chartType}_${normalized}_${date}.json`;
}

export async function takeSnapshot(request: SnapshotRequest) {
  const date = request.date || todayString();
  if (!isIsoDate(date)) throw new Error('快照日期格式无效');
  const chartTypes = request.chartTypes?.length ? request.chartTypes : [...CHART_TYPES];
  const snapshots = [];
  // Validate all targets before loading or writing anything.
  for (const chartType of chartTypes) snapshotFilename(chartType, request.underlying, date);
  const loaded = await loadAllData();
  const filtered = applyFilters(loaded.products, request.underlying, request.osPctMin, request.osPctMax);

  for (const chartType of chartTypes) {
    const filename = snapshotFilename(chartType, request.underlying, date);
    await snapshotStore.save({
      chartType,
      underlying: normalizeUnderlying(request.underlying),
      timestamp: date,
      label: date,
      osPctMin: request.osPctMin ?? 0,
      osPctMax: request.osPctMax ?? 100,
      data: computeChartData(chartType, filtered),
      products: filtered,
      dataDates: loaded.dataDates,
    }, filename);
    snapshots.push({ chartType, filename, date, productCount: filtered.length });
  }

  return { success: true, underlying: normalizeUnderlying(request.underlying), date, snapshots };
}

export async function querySnapshot(request: QuerySnapshotRequest) {
  await ensureSnapshotsDir();
  const underlying = normalizeUnderlying(request.underlying);
  let filename: string | undefined;

  if (request.date) {
    if (!isIsoDate(request.date)) throw new Error('快照日期格式无效');
    filename = snapshotFilename(request.chartType, underlying, request.date);
  } else {
    const prefix = `${request.chartType}_${underlying}_`;
    const files = await fs.readdir(SNAPSHOTS_DIR);
    filename = files
      .filter((file) => file.startsWith(prefix) && file.endsWith('.json'))
      .sort()
      .reverse()[0];
  }

  if (!filename) {
    return { success: false, error: 'SNAPSHOT_NOT_FOUND', message: `未找到 ${underlying} ${request.chartType} 的快照` };
  }

  if (!/^(callprice|strikeprice|warrantlisting|cbbclisting)_[A-Z0-9]+_\d{4}-\d{2}-\d{2}(?:T\d{2}-\d{2}-\d{2}-\d{3}Z)?\.json$/.test(filename)) {
    throw new Error('快照文件名无效');
  }
  const filePath = path.resolve(SNAPSHOTS_DIR, filename);
  if (path.dirname(filePath) !== path.resolve(SNAPSHOTS_DIR)) throw new Error('快照路径无效');
  try {
    const content = await snapshotStore.read(filename);
    return { success: true, filename, ...content };
  } catch (error: any) {
    if (error?.code === 'ENOENT') {
      return { success: false, error: 'SNAPSHOT_NOT_FOUND', message: `快照文件不存在: ${filename}` };
    }
    throw error;
  }
}
