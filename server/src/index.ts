import path from 'path';
import fs from 'fs/promises';
import { createHash } from 'crypto';
import dotenv from 'dotenv';
import net from 'net';
import express from 'express';
import cors from 'cors';
import { cbbcRouter } from './routes/cbbc';
import { warrantRouter } from './routes/warrant';
import { underlyingsRouter } from './routes/underlyings';
import { bitcoinRouter } from './routes/bitcoin';
import { getLoadingStatus, fetchCBBCList, fetchWarrantList, forceDownloadCBBC, forceDownloadWarrant } from './services/hkexService';
import { isCacheValid, hasTodayCache } from './services/cacheService';
import { parseCBBCcsv, parseWarrantCSV } from './services/csvParser';
import { hongKongDateString, isIsoDate } from '../../shared/date';
import { DerivativeProduct } from '../../shared/types';
import { getUnderlyingPriceAtDates } from './services/underlyingPriceHistory';
import { readHistoricalExpiryWarrants, syncHistoricalExpiryWarrants } from './services/historicalExpiryWarrantService';

function findProjectRoot(startDir: string): string {
  let current = startDir;
  for (let i = 0; i < 10; i++) {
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

const PROJECT_ROOT = process.env.PROJECT_ROOT || findProjectRoot(__dirname);
dotenv.config({ path: path.join(PROJECT_ROOT, '.env') });

const SERVER_PORT = Number(process.env.SERVER_PORT) || 3001;
const CLIENT_PORT = Number(process.env.CLIENT_PORT) || 5173;

/**
 * 检测端口是否被占用
 * 被占用时打印详细报错信息并退出
 */
function checkPort(port: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const tester = net.createServer();
    tester.once('error', (err: NodeJS.ErrnoException) => {
      if (err.code === 'EADDRINUSE') {
        console.error(`
❌ 端口 ${port} 已被占用！

可能原因：
  - 其他项目正在使用此端口
  - 上次启动的进程未正确关闭

解决方法：
  1. 查找占用进程：
     Windows:  netstat -ano | findstr :${port}
               taskkill /PID <PID> /F
     macOS:    lsof -i :${port}
               kill -9 <PID>
  2. 或修改项目根目录 .env 使用其他端口：
     SERVER_PORT=${port + 1}
`);
        process.exit(1);
      }
      reject(err);
    });
    tester.once('listening', () => {
      tester.close(() => resolve());
    });
    tester.listen(port);
  });
}

const app = express();

// CORS 中间件 — 动态构造允许的 origin
app.use(cors({
  origin: [`http://localhost:${CLIENT_PORT}`, 'http://localhost:3000'],
  credentials: true,
}));

app.use(express.json({ limit: '10mb' }));

// API 路由
app.use('/api/cbbc', cbbcRouter);
app.use('/api/warrant', warrantRouter);
app.use('/api', underlyingsRouter);
app.use('/api/bitcoin', bitcoinRouter);

// 数据加载状态查询（前端轮询用于显示进度）
app.get('/api/loading-status', (_req, res) => {
  res.json(getLoadingStatus());
});

// 强制下载最新数据
app.post('/api/force-download', async (_req, res) => {
  try {
    const [cbbcHasToday, warrantHasToday] = await Promise.all([
      hasTodayCache('cbbc'),
      hasTodayCache('warrant'),
    ]);

    if (cbbcHasToday && warrantHasToday) {
      res.json({ downloaded: false, message: '今日数据已是最新' });
      return;
    }

    // 并行下载缺失的数据（直接从 HKEX 下载，跳过缓存）
    const tasks: Promise<any>[] = [];
    if (!cbbcHasToday) tasks.push(forceDownloadCBBC());
    if (!warrantHasToday) tasks.push(forceDownloadWarrant());
    await Promise.all(tasks);

    res.json({ downloaded: true, message: '下载完成' });
  } catch (error) {
    console.error('Force download error:', error);
    res.status(500).json({ downloaded: false, message: (error as Error).message });
  }
});

// 获取可用缓存日期列表
const CACHE_DIR = path.join(PROJECT_ROOT, 'data/cache');

app.get('/api/cache-dates', async (_req, res) => {
  try {
    const files = await fs.readdir(CACHE_DIR);
    const cbbcDates = new Set<string>();
    const warrantDates = new Set<string>();

    for (const f of files) {
      const cbbcMatch = f.match(/^cbbc_(\d{4}-\d{2}-\d{2})\.csv$/);
      if (cbbcMatch) cbbcDates.add(cbbcMatch[1]);
      const warrantMatch = f.match(/^warrant_(\d{4}-\d{2}-\d{2})\.csv$/);
      if (warrantMatch) warrantDates.add(warrantMatch[1]);
    }

    // 只返回 CBBC 和 Warrant 都有的日期
    const dates = [...cbbcDates].filter(d => warrantDates.has(d)).sort().reverse();
    res.json({ dates });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

// 按日期读取快照数据
app.get('/api/snapshot/:date', async (req, res) => {
  const { date } = req.params;

  // 格式校验
  if (!isIsoDate(date)) {
    res.status(400).json({ error: '无效日期格式，必须为 YYYY-MM-DD' });
    return;
  }

  const cbbcPath = path.join(CACHE_DIR, `cbbc_${date}.csv`);
  const warrantPath = path.join(CACHE_DIR, `warrant_${date}.csv`);

  try {
    const [cbbcBuffer, warrantBuffer] = await Promise.all([
      fs.readFile(cbbcPath),
      fs.readFile(warrantPath),
    ]);

    const { products: cbbcProducts } = parseCBBCcsv(cbbcBuffer);
    const { products: warrantProducts } = parseWarrantCSV(warrantBuffer);

    res.json({ data: [...cbbcProducts, ...warrantProducts], date });
  } catch (error: any) {
    if (error.code === 'ENOENT') {
      res.status(404).json({ error: `日期 ${date} 的缓存数据不存在` });
    } else {
      res.status(500).json({ error: (error as Error).message });
    }
  }
});

app.get('/api/underlying-price-at-dates', async (req, res) => {
  try {
    const underlying = typeof req.query.underlying === 'string' ? req.query.underlying.trim() : '';
    const rawDates = typeof req.query.dates === 'string' ? req.query.dates : '';
    const dates = [...new Set(rawDates.split(',').map(value => value.trim()).filter(isIsoDate))];
    if (!underlying || !/^[A-Za-z0-9]+$/.test(underlying) || dates.length === 0 || dates.length > 500) {
      res.status(400).json({ error: '需要有效的 underlying 和 dates 参数' });
      return;
    }
    const data = await getUnderlyingPriceAtDates(underlying, dates);
    res.json({ data });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

// ========== 历史到期窝轮数据 ==========
// These endpoints operate only on the persistent history directory. The
// synchronisation endpoint is the sole operation that scans data/cache.
function queryUnderlying(req: express.Request): string | null {
  const value = typeof req.query.underlying === 'string' ? req.query.underlying.trim() : '';
  return isSafeUnderlying(value) ? value.toUpperCase() : null;
}

app.post('/api/historical-expiry-warrants/sync', async (req, res) => {
  const underlying = queryUnderlying(req);
  if (!underlying) {
    res.status(400).json({ error: '需要有效的 underlying 参数' });
    return;
  }
  try {
    const result = await syncHistoricalExpiryWarrants(underlying);
    res.json(result);
  } catch (error) {
    console.error('Historical expiry warrant sync error:', error);
    res.status(500).json({ error: (error as Error).message });
  }
});

app.get('/api/historical-expiry-warrants', async (req, res) => {
  const underlying = queryUnderlying(req);
  if (!underlying) {
    res.status(400).json({ error: '需要有效的 underlying 参数' });
    return;
  }
  try {
    const data = await readHistoricalExpiryWarrants(underlying);
    res.json({ underlying, data });
  } catch (error) {
    console.error('Historical expiry warrant read error:', error);
    res.status(500).json({ error: (error as Error).message });
  }
});

// ========== 快照 API ==========
const SNAPSHOTS_DIR = path.join(PROJECT_ROOT, 'data/snapshots');
const PRODUCT_ARCHIVES_DIR = path.join(SNAPSHOTS_DIR, 'products');
const CHART_TYPES = new Set(['callprice', 'strikeprice', 'warrantlisting', 'cbbclisting']);
const UNDERLYING_PATTERN = /^[A-Za-z0-9]+$/;
const SNAPSHOT_FILENAME_PATTERN = /^(callprice|strikeprice|warrantlisting|cbbclisting)_[A-Za-z0-9]+_\d{4}-\d{2}-\d{2}(?:T\d{2}-\d{2}-\d{2}-\d{3}Z)?\.json$/;
const PRODUCT_ARCHIVE_FILENAME_PATTERN = /^products_[A-Za-z0-9]+_\d{4}-\d{2}-\d{2}_[a-f0-9]{16}\.json$/;

function isSafeUnderlying(value: unknown): value is string {
  return typeof value === 'string' && UNDERLYING_PATTERN.test(value);
}

function isSafeSnapshotFilename(value: unknown): value is string {
  if (typeof value !== 'string' || !SNAPSHOT_FILENAME_PATTERN.test(value)) return false;
  const resolved = path.resolve(SNAPSHOTS_DIR, value);
  return path.dirname(resolved) === path.resolve(SNAPSHOTS_DIR);
}

function isSafeProductArchiveFilename(value: unknown): value is string {
  if (typeof value !== 'string' || !PRODUCT_ARCHIVE_FILENAME_PATTERN.test(value)) return false;
  const resolved = path.resolve(PRODUCT_ARCHIVES_DIR, value);
  return path.dirname(resolved) === path.resolve(PRODUCT_ARCHIVES_DIR);
}

function snapshotPath(filename: string): string {
  return path.resolve(SNAPSHOTS_DIR, filename);
}

async function ensureSnapshotsDir() {
  try { await fs.access(SNAPSHOTS_DIR); } catch { await fs.mkdir(SNAPSHOTS_DIR, { recursive: true }); }
}

async function ensureProductArchivesDir() {
  await ensureSnapshotsDir();
  try { await fs.access(PRODUCT_ARCHIVES_DIR); } catch { await fs.mkdir(PRODUCT_ARCHIVES_DIR, { recursive: true }); }
}

function productArchiveFilename(underlying: string, date: string, products: DerivativeProduct[]): string {
  const digest = createHash('sha256').update(JSON.stringify(products)).digest('hex').slice(0, 16);
  return `products_${underlying}_${date}_${digest}.json`;
}

async function writeProductArchive(underlying: string, date: string, products: DerivativeProduct[]): Promise<string> {
  await ensureProductArchivesDir();
  const filename = productArchiveFilename(underlying, date, products);
  const filePath = path.resolve(PRODUCT_ARCHIVES_DIR, filename);
  try {
    await fs.access(filePath);
  } catch {
    await fs.writeFile(filePath, JSON.stringify({ archiveVersion: 1, underlying, sourceCacheDate: date, products }, null, 2));
  }
  return filename;
}

// 保存快照（每日唯一，同日覆盖）
app.post('/api/snapshots', async (req, res) => {
  try {
    const { chartType, underlying, timestamp, osPctMin, osPctMax, data, products } = req.body;
    if (!CHART_TYPES.has(chartType) || !isSafeUnderlying(underlying) || !Array.isArray(data) || (products !== undefined && !Array.isArray(products))) {
      res.status(400).json({ error: '缺少必要字段' });
      return;
    }
    if (Array.isArray(products) && products.length > 20000) {
      res.status(400).json({ error: '产品记录数量超过限制' });
      return;
    }
    // 使用日期部分作为文件名（YYYY-MM-DD），同日同图表同股票覆盖
    const dateStr = typeof timestamp === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(timestamp)
      ? timestamp
      : (typeof timestamp === 'string' && timestamp.length >= 10 ? timestamp.slice(0, 10) : hongKongDateString());
    if (!isIsoDate(dateStr)) {
      res.status(400).json({ error: '无效日期格式，必须为 YYYY-MM-DD' });
      return;
    }
    const filename = `${chartType}_${underlying}_${dateStr}.json`;
    if (!isSafeSnapshotFilename(filename)) {
      res.status(400).json({ error: '非法快照文件名' });
      return;
    }
    await ensureSnapshotsDir();
    const filePath = snapshotPath(filename);
    let productArchive: string | undefined;
    let detailsStatus: 'embedded' | 'missing' = 'missing';
    if (Array.isArray(products)) {
      productArchive = await writeProductArchive(underlying, dateStr, products as DerivativeProduct[]);
      detailsStatus = 'embedded';
    }
    await fs.writeFile(filePath, JSON.stringify({
      snapshotVersion: 2,
      chartType,
      underlying,
      timestamp: dateStr,
      label: dateStr,
      osPctMin,
      osPctMax,
      data,
      productArchive,
      productCount: Array.isArray(products) ? products.length : 0,
      sourceCacheDate: dateStr,
      detailsStatus,
      ...(detailsStatus === 'missing' ? { missingReason: '保存快照时未提供产品记录' } : {}),
    }, null, 2));
    res.json({ success: true, filename });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

// 获取快照列表
app.get('/api/snapshots', async (req, res) => {
  try {
    await ensureSnapshotsDir();
    const { chartType, underlying } = req.query as { chartType?: string; underlying?: string };
    if ((chartType && !CHART_TYPES.has(chartType)) || (underlying && !isSafeUnderlying(underlying))) {
      res.status(400).json({ error: '非法快照查询参数' });
      return;
    }
    const files = await fs.readdir(SNAPSHOTS_DIR);
    const prefix = `${chartType || ''}_${underlying || ''}`;
    const matched = files
      .filter(f => f.endsWith('.json') && (!chartType || !underlying || f.startsWith(prefix)))
      .sort().reverse();

    const snapshots = await Promise.all(matched.map(async (filename) => {
      try {
        const content = JSON.parse(await fs.readFile(snapshotPath(filename), 'utf-8'));
        return {
          filename,
          timestamp: content.timestamp,
          label: content.label,
          chartType: content.chartType,
          underlying: content.underlying,
          snapshotVersion: content.snapshotVersion,
          detailsStatus: content.detailsStatus,
          productCount: content.productCount || 0,
        };
      } catch { return null; }
    }));

    res.json({ snapshots: snapshots.filter(Boolean) });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

// 读取快照
app.get('/api/snapshots/:filename', async (req, res) => {
  try {
    if (!isSafeSnapshotFilename(req.params.filename)) {
      res.status(400).json({ error: '非法快照文件名' });
      return;
    }
    const filePath = snapshotPath(req.params.filename);
    const content = await fs.readFile(filePath, 'utf-8');
    const snapshot = JSON.parse(content) as Record<string, any>;
    if (snapshot.snapshotVersion === 2 && snapshot.productArchive && isSafeProductArchiveFilename(snapshot.productArchive)) {
      try {
        const archive = JSON.parse(await fs.readFile(path.resolve(PRODUCT_ARCHIVES_DIR, snapshot.productArchive), 'utf-8'));
        snapshot.products = Array.isArray(archive.products) ? archive.products : [];
      } catch {
        snapshot.products = [];
        snapshot.detailsStatus = 'unavailable';
        snapshot.missingReason = '共享历史产品归档不存在';
      }
    } else if (snapshot.snapshotVersion === 2) {
      snapshot.products = [];
    }
    res.json(snapshot);
  } catch (error: any) {
    if (error.code === 'ENOENT') {
      res.status(404).json({ error: '快照文件不存在' });
    } else {
      res.status(500).json({ error: (error as Error).message });
    }
  }
});

// 健康检查
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// 启动前检测端口，通过后监听
checkPort(SERVER_PORT).then(() => {
  app.listen(SERVER_PORT, () => {
    console.log(`🚀 Server running on http://localhost:${SERVER_PORT}`);
  });
});

export default app;
