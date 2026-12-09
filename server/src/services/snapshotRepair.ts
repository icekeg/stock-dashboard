import fs from 'fs/promises';
import path from 'path';
import { randomUUID } from 'crypto';
import { isIsoDate } from '../../../shared/date';
import { calcCallPriceDistribution, calcListingDateDistribution, calcStrikePriceDistribution } from '../../../shared/analytics';
import { DerivativeProduct } from '../../../shared/types';
import { parseCBBCcsv, parseWarrantCSV } from './csvParser';
import { createSnapshotStore, isSnapshotFilename, SnapshotWrite, writeJsonAtomic } from './snapshotStore';

export interface RepairOptions { underlying?: string; from?: string; to?: string; apply?: boolean }

export function equalSnapshotValues(left: unknown, right: unknown): boolean {
  if (typeof left === 'number' && typeof right === 'number') return Math.abs(left - right) <= 1e-9;
  if (Array.isArray(left) && Array.isArray(right)) return left.length === right.length && left.every((value, index) => equalSnapshotValues(value, right[index]));
  if (left && right && typeof left === 'object' && typeof right === 'object') {
    const a = left as Record<string, unknown>, b = right as Record<string, unknown>;
    return Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(key => Object.prototype.hasOwnProperty.call(b, key) && equalSnapshotValues(a[key], b[key]));
  }
  return left === right;
}

export async function repairSnapshotArchives(projectRoot: string, options: RepairOptions = {}) {
  if ((options.from && !isIsoDate(options.from)) || (options.to && !isIsoDate(options.to)) || (options.from && options.to && options.from > options.to) || (options.underlying && !/^[A-Za-z0-9]+$/.test(options.underlying))) throw new Error('修复筛选参数无效');
  const store = createSnapshotStore(projectRoot);
  const files = (await fs.readdir(store.directory)).filter(isSnapshotFilename).sort();
  const cache = new Map<string, DerivativeProduct[] | null>();
  const backupDirectory = path.join(store.directory, 'backups', `repair-${new Date().toISOString().replace(/[:.]/g, '-')}-${randomUUID().slice(0, 8)}`);
  const rows: { filename: string; status: string; productCount?: number; reason?: string; written: boolean }[] = [];

  async function readProducts(type: 'cbbc' | 'warrant', date: string) {
    if (!isIsoDate(date)) throw new Error('快照源日期无效');
    const key = `${type}_${date}`;
    if (!cache.has(key)) {
      try {
        const buffer = await fs.readFile(path.join(projectRoot, 'data/cache', `${key}.csv`));
        cache.set(key, (type === 'cbbc' ? parseCBBCcsv(buffer) : parseWarrantCSV(buffer)).products);
      } catch (error: any) {
        if (error.code !== 'ENOENT') throw error;
        cache.set(key, null);
      }
    }
    return cache.get(key)!;
  }

  for (const filename of files) {
    const target = path.join(store.directory, filename);
    const original = await fs.readFile(target, 'utf8');
    const snapshot = JSON.parse(original) as SnapshotWrite;
    const date = snapshot.timestamp?.slice(0, 10);
    if ((options.underlying && snapshot.underlying?.toUpperCase() !== options.underlying.toUpperCase()) || (options.from && date < options.from) || (options.to && date > options.to)) continue;
    if (!isIsoDate(date)) throw new Error(`无效快照日期: ${filename}`);
    const current = await store.read(filename);
    if (snapshot.snapshotVersion === 2 && (current.detailsStatus === 'verified' || current.detailsStatus === 'embedded' || current.detailsStatus === 'missing' || current.detailsStatus === 'mismatch')) {
      rows.push({ filename, status: 'skipped', reason: '已处理的 v2 快照保持原状', written: false });
      continue;
    }
    const dates = snapshot.dataDates ?? { cbbc: snapshot.sourceCacheDate ?? date, warrant: snapshot.sourceCacheDate ?? date };
    const [cbbc, warrant] = await Promise.all([readProducts('cbbc', dates.cbbc), readProducts('warrant', dates.warrant)]);
    const products = cbbc && warrant ? [...cbbc, ...warrant].filter(p => p.underlying.trim().toUpperCase() === snapshot.underlying.toUpperCase() && p.outstandingPct >= Number(snapshot.osPctMin ?? 0) && p.outstandingPct <= Number(snapshot.osPctMax ?? 100)) : undefined;
    const calculated = products === undefined ? undefined : snapshot.chartType === 'callprice' ? calcCallPriceDistribution(products) : snapshot.chartType === 'strikeprice' ? calcStrikePriceDistribution(products) : calcListingDateDistribution(products);
    const status = products === undefined ? 'missing' : equalSnapshotValues(calculated, snapshot.data) ? 'verified' : 'mismatch';
    const reason = status === 'missing' ? `历史缓存缺失: CBBC ${dates.cbbc}, 窝轮 ${dates.warrant}` : status === 'mismatch' ? '历史缓存重算结果与快照统计不一致' : undefined;
    let written = false;
    if (options.apply) {
      if (await fs.readFile(target, 'utf8') !== original) throw new Error(`快照已变化，请重试: ${filename}`);
      await fs.mkdir(backupDirectory, { recursive: true });
      await fs.writeFile(path.join(backupDirectory, filename), original, { encoding: 'utf8', flag: 'wx' });
      await store.save({ ...snapshot, products: status === 'verified' ? products : undefined, detailsStatus: status, missingReason: reason, dataDates: dates }, filename);
      written = true;
    }
    rows.push({ filename, status, productCount: status === 'verified' ? products?.length : undefined, reason, written });
  }
  const summary = rows.reduce<Record<string, number>>((counts, row) => { counts[row.status] = (counts[row.status] ?? 0) + 1; return counts; }, {});
  const report = { apply: !!options.apply, summary, backupDirectory: rows.some(row => row.written) ? backupDirectory : undefined, rows };
  if (report.backupDirectory) await writeJsonAtomic(path.join(report.backupDirectory, 'report.json'), report);
  return report;
}
