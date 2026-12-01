import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { parseCBBCcsv, parseWarrantCSV } from '../server/src/services/csvParser';
import {
  calcCallPriceDistribution,
  calcListingDateDistribution,
  calcStrikePriceDistribution,
} from '../shared/analytics';
import { DerivativeProduct } from '../shared/types';

const projectRoot = process.cwd();
const snapshotsDir = path.join(projectRoot, 'data', 'snapshots');
const archivesDir = path.join(snapshotsDir, 'products');

type Snapshot = Record<string, any>;

function archiveFilename(underlying: string, date: string, products: DerivativeProduct[]): string {
  const digest = createHash('sha256').update(JSON.stringify(products)).digest('hex').slice(0, 16);
  return `products_${underlying}_${date}_${digest}.json`;
}

function equalValues(left: unknown, right: unknown): boolean {
  if (typeof left === 'number' && typeof right === 'number') {
    return Math.abs(left - right) <= 1e-9;
  }
  if (Array.isArray(left) && Array.isArray(right)) {
    return left.length === right.length && left.every((value, index) => equalValues(value, right[index]));
  }
  if (left && right && typeof left === 'object' && typeof right === 'object') {
    const leftRecord = left as Record<string, unknown>;
    const rightRecord = right as Record<string, unknown>;
    const keys = Object.keys(leftRecord);
    return keys.length === Object.keys(rightRecord).length
      && keys.every((key) => Object.prototype.hasOwnProperty.call(rightRecord, key) && equalValues(leftRecord[key], rightRecord[key]));
  }
  return left === right;
}

function calculate(chartType: string, products: DerivativeProduct[]) {
  if (chartType === 'callprice') return calcCallPriceDistribution(products);
  if (chartType === 'strikeprice') return calcStrikePriceDistribution(products);
  if (chartType === 'warrantlisting' || chartType === 'cbbclisting') return calcListingDateDistribution(products);
  throw new Error(`不支持的图表类型: ${chartType}`);
}

async function readHistoricalProducts(date: string, cache: Map<string, DerivativeProduct[]>): Promise<DerivativeProduct[] | null> {
  if (cache.has(date)) return cache.get(date)!;
  const cbbcPath = path.join(projectRoot, 'data', 'cache', `cbbc_${date}.csv`);
  const warrantPath = path.join(projectRoot, 'data', 'cache', `warrant_${date}.csv`);
  try {
    const [cbbcBuffer, warrantBuffer] = await Promise.all([fs.readFile(cbbcPath), fs.readFile(warrantPath)]);
    const products = [
      ...parseCBBCcsv(cbbcBuffer).products,
      ...parseWarrantCSV(warrantBuffer).products,
    ];
    cache.set(date, products);
    return products;
  } catch (error: any) {
    if (error?.code === 'ENOENT') return null;
    throw error;
  }
}

async function migrate() {
  await fs.mkdir(archivesDir, { recursive: true });
  const files = (await fs.readdir(snapshotsDir)).filter((file) => file.endsWith('.json')).sort();
  const productCache = new Map<string, DerivativeProduct[]>();
  const summary = { verified: 0, missing: 0, unavailable: 0, archivesCreated: 0 };

  for (const filename of files) {
    const filePath = path.join(snapshotsDir, filename);
    const snapshot = JSON.parse(await fs.readFile(filePath, 'utf8')) as Snapshot;
    const date = typeof snapshot.timestamp === 'string' ? snapshot.timestamp.slice(0, 10) : '';
    const underlying = typeof snapshot.underlying === 'string' ? snapshot.underlying.trim().toUpperCase() : '';
    const historicalProducts = date && underlying ? await readHistoricalProducts(date, productCache) : null;

    const migrated: Snapshot = {
      ...snapshot,
      snapshotVersion: 2,
      sourceCacheDate: date,
      productCount: 0,
    };
    delete migrated.products;
    delete migrated.productArchive;
    delete migrated.missingReason;

    if (!historicalProducts) {
      migrated.detailsStatus = 'missing';
      migrated.missingReason = `历史缓存缺失: ${date}`;
      summary.missing++;
      await fs.writeFile(filePath, `${JSON.stringify(migrated, null, 2)}\n`, 'utf8');
      continue;
    }

    const filtered = historicalProducts.filter((product) => (
      product.underlying.trim().toUpperCase() === underlying
      && product.outstandingPct >= Number(snapshot.osPctMin ?? 0)
      && product.outstandingPct <= Number(snapshot.osPctMax ?? 100)
    ));
    const calculated = calculate(snapshot.chartType, filtered);
    if (!equalValues(calculated, snapshot.data)) {
      migrated.detailsStatus = 'unavailable';
      migrated.missingReason = '历史缓存重算结果与快照统计不一致';
      summary.unavailable++;
      await fs.writeFile(filePath, `${JSON.stringify(migrated, null, 2)}\n`, 'utf8');
      continue;
    }

    const archive = archiveFilename(underlying, date, filtered);
    const archivePath = path.join(archivesDir, archive);
    try {
      await fs.access(archivePath);
    } catch {
      await fs.writeFile(archivePath, JSON.stringify({ archiveVersion: 1, underlying, sourceCacheDate: date, products: filtered }, null, 2), 'utf8');
      summary.archivesCreated++;
    }
    migrated.productArchive = archive;
    migrated.productCount = filtered.length;
    migrated.detailsStatus = 'verified';
    summary.verified++;
    await fs.writeFile(filePath, `${JSON.stringify(migrated, null, 2)}\n`, 'utf8');
  }

  console.log(JSON.stringify({ snapshots: files.length, ...summary }, null, 2));
}

migrate().catch((error) => {
  console.error(`快照产品归档迁移失败: ${(error as Error).message}`);
  process.exitCode = 1;
});
