import fs from 'fs/promises';
import path from 'path';
import { createHash, randomUUID } from 'crypto';
import { isIsoDate } from '../../../shared/date';
import { ChartSnapshotPayload } from '../../../shared/snapshot';
import { DerivativeProduct } from '../../../shared/types';

export const SNAPSHOT_CHART_TYPES = ['callprice', 'strikeprice', 'warrantlisting', 'cbbclisting'] as const;
export type SnapshotChartType = typeof SNAPSHOT_CHART_TYPES[number];
const snapshotPattern = /^(callprice|strikeprice|warrantlisting|cbbclisting)_[A-Za-z0-9]+_\d{4}-\d{2}-\d{2}(?:T\d{2}-\d{2}-\d{2}-\d{3}Z)?\.json$/;
const archivePattern = /^products_[A-Za-z0-9]+_\d{4}-\d{2}-\d{2}_[a-f0-9]{16}\.json$/;

export function isSnapshotFilename(value: unknown): value is string {
  return typeof value === 'string' && snapshotPattern.test(value);
}

export async function writeJsonAtomic(filePath: string, value: unknown): Promise<void> {
  const temporary = `${filePath}.${randomUUID()}.tmp`;
  try {
    await fs.writeFile(temporary, JSON.stringify(value, null, 2), { encoding: 'utf8', flag: 'wx' });
    await fs.rename(temporary, filePath);
  } finally {
    await fs.unlink(temporary).catch(error => { if (error.code !== 'ENOENT') throw error; });
  }
}

export interface SnapshotWrite extends ChartSnapshotPayload {
  chartType: SnapshotChartType;
  underlying: string;
  timestamp: string;
}

/** Used by HTTP, MCP, the daily task, and offline repairs. */
export function createSnapshotStore(projectRoot: string) {
  const directory = path.resolve(projectRoot, 'data/snapshots');
  const archives = path.join(directory, 'products');
  const filePath = (filename: string) => {
    if (!isSnapshotFilename(filename)) throw new Error('非法快照文件名');
    return path.join(directory, filename);
  };

  async function save(input: SnapshotWrite, filename = `${input.chartType}_${input.underlying}_${input.timestamp.slice(0, 10)}.json`) {
    const date = input.timestamp.slice(0, 10);
    if (!SNAPSHOT_CHART_TYPES.includes(input.chartType) || !/^[A-Za-z0-9]+$/.test(input.underlying) || !isIsoDate(date) || !Array.isArray(input.data)) throw new Error('快照参数无效');
    const target = filePath(filename);
    if (input.dataDates && (!isIsoDate(input.dataDates.cbbc) || !isIsoDate(input.dataDates.warrant))) throw new Error('源数据日期无效');
    const sourceDate = input.dataDates
      ? (input.dataDates.cbbc === input.dataDates.warrant ? input.dataDates.cbbc : undefined)
      : input.sourceCacheDate;
    if (sourceDate !== undefined && !isIsoDate(sourceDate)) throw new Error('源数据日期无效');
    if (input.products !== undefined && (!Array.isArray(input.products) || input.products.length > 20000 || input.products.some(p => p.underlying?.toUpperCase() !== input.underlying.toUpperCase()))) throw new Error('快照产品集合无效');
    await fs.mkdir(archives, { recursive: true });
    const snapshot: ChartSnapshotPayload = { ...input, snapshotVersion: 2, label: input.label ?? date, sourceCacheDate: sourceDate };
    delete snapshot.products;
    delete snapshot.productArchive;
    delete snapshot.missingReason;
    if (input.products !== undefined) {
      const digest = createHash('sha256').update(JSON.stringify(input.products)).digest('hex').slice(0, 16);
      const archiveName = `products_${input.underlying}_${sourceDate ?? date}_${digest}.json`;
      const archive = { archiveVersion: 1, underlying: input.underlying, sourceCacheDate: sourceDate, dataDates: input.dataDates, products: input.products };
      const archivePath = path.join(archives, archiveName);
      // Restore a corrupt content-addressed file instead of preserving a broken reference.
      let existing: unknown;
      try { existing = JSON.parse(await fs.readFile(archivePath, 'utf8')); } catch { /* create or repair */ }
      if (JSON.stringify(existing) !== JSON.stringify(archive)) await writeJsonAtomic(archivePath, archive);
      snapshot.productArchive = archiveName;
      snapshot.productCount = input.products.length;
      snapshot.detailsStatus = input.detailsStatus === 'verified' ? 'verified' : 'embedded';
    } else {
      snapshot.productCount = 0;
      snapshot.detailsStatus = input.detailsStatus === 'mismatch' ? 'mismatch' : 'missing';
      snapshot.missingReason = input.missingReason || '保存快照时未提供产品记录';
    }
    await writeJsonAtomic(target, snapshot);
    return { filename, snapshot };
  }

  async function read(filename: string): Promise<ChartSnapshotPayload> {
    const snapshot = JSON.parse(await fs.readFile(filePath(filename), 'utf8')) as ChartSnapshotPayload;
    snapshot.products = [];
    if (snapshot.snapshotVersion !== 2) {
      snapshot.detailsStatus = 'legacy';
      return snapshot;
    }
    if (snapshot.detailsStatus !== 'embedded' && snapshot.detailsStatus !== 'verified') return snapshot;
    try {
      if (!snapshot.productArchive || !archivePattern.test(snapshot.productArchive)) throw new Error('归档引用无效');
      const archive = JSON.parse(await fs.readFile(path.join(archives, snapshot.productArchive), 'utf8'));
      const products: DerivativeProduct[] = archive.products;
      if (archive.underlying !== snapshot.underlying || !Array.isArray(products) || products.length !== snapshot.productCount || products.some(p => p.underlying?.toUpperCase() !== snapshot.underlying?.toUpperCase())) throw new Error('归档产品不匹配');
      if (snapshot.sourceCacheDate && archive.sourceCacheDate !== snapshot.sourceCacheDate) throw new Error('归档源日期不匹配');
      const archiveDates = archive.dataDates ?? { cbbc: archive.sourceCacheDate, warrant: archive.sourceCacheDate };
      if (snapshot.dataDates && (archiveDates.cbbc !== snapshot.dataDates.cbbc || archiveDates.warrant !== snapshot.dataDates.warrant)) throw new Error('归档数据来源不匹配');
      const digest = createHash('sha256').update(JSON.stringify(products)).digest('hex').slice(0, 16);
      if (!snapshot.productArchive.endsWith(`_${digest}.json`)) throw new Error('归档内容校验失败');
      snapshot.products = products;
    } catch {
      snapshot.detailsStatus = 'unavailable';
      snapshot.missingReason = '共享历史产品归档不存在或校验失败';
    }
    return snapshot;
  }
  return { save, read, directory };
}
