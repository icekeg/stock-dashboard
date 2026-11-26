import fs from 'node:fs/promises';
import path from 'node:path';
import { parseCBBCcsv } from '../server/src/services/csvParser';
import { calcCallPriceDistribution, CBBC_CALL_PRICE_BIN_SIZE } from '../shared/analytics';

const projectRoot = process.cwd();
const date = process.argv[2] || '2026-11-24';
const underlying = (process.argv[3] || '00700').trim().toUpperCase();
const cachePath = path.join(projectRoot, 'data', 'cache', `cbbc_${date}.csv`);
const snapshotPath = path.join(projectRoot, 'data', 'snapshots', `callprice_${underlying}_${date}.json`);

async function migrate() {
  const [cacheBuffer, snapshotText] = await Promise.all([
    fs.readFile(cachePath),
    fs.readFile(snapshotPath, 'utf8'),
  ]);

  const snapshot = JSON.parse(snapshotText) as {
    chartType?: string;
    underlying?: string;
    timestamp?: string;
    label?: string;
    data?: unknown;
    [key: string]: unknown;
  };

  if (snapshot.chartType !== 'callprice' || snapshot.underlying?.toUpperCase() !== underlying) {
    throw new Error(`快照元数据不匹配: 期望 callprice/${underlying}，实际 ${snapshot.chartType}/${snapshot.underlying}`);
  }
  if (snapshot.timestamp !== date || snapshot.label !== date) {
    throw new Error(`快照日期不匹配: 期望 ${date}，实际 ${snapshot.timestamp}/${snapshot.label}`);
  }

  const { products } = parseCBBCcsv(cacheBuffer);
  const datedProducts = products.filter((product) => product.underlying.trim().toUpperCase() === underlying);
  const expectedProducts = datedProducts.filter((product) => product.callPrice !== undefined && product.callPrice > 0);
  if (expectedProducts.length === 0) {
    throw new Error(`缓存中没有 ${date} ${underlying} 的有效 CBBC 回收价数据`);
  }

  const data = calcCallPriceDistribution(datedProducts);
  const invalidBins = data.filter((item) => item.rangeMax - item.rangeMin !== CBBC_CALL_PRICE_BIN_SIZE);
  const totalCount = data.reduce((sum, item) => sum + item.totalCount, 0);
  if (invalidBins.length > 0 || totalCount !== expectedProducts.length) {
    throw new Error(`重算结果校验失败: bins=${data.length}, invalidBins=${invalidBins.length}, total=${totalCount}, expected=${expectedProducts.length}`);
  }

  const migrated = { ...snapshot, data };
  await fs.writeFile(snapshotPath, `${JSON.stringify(migrated, null, 2)}\n`, 'utf8');
  console.log(`已迁移 ${snapshotPath}: ${data.length} 个 20 元区间，${totalCount} 个产品`);
}

migrate().catch((error) => {
  console.error(`迁移失败: ${(error as Error).message}`);
  process.exitCode = 1;
});
