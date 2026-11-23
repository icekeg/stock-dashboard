import axios from 'axios';
import AdmZip from 'adm-zip';
import fs from 'fs/promises';
import path from 'path';
import { DerivativeProduct } from '../../../shared/types';
import { parseCBBCcsv, parseWarrantCSV } from './csvParser';
import {
  readCache, writeCache, isCacheValid,
  getHistoryCachePath, isHistoryCacheValid,
  getWarrantHistoryCachePath, isWarrantHistoryCacheValid
} from './cacheService';

const HKEX_CBBC_URL = 'https://www.hkex.com.hk/eng/cbbc/search/cbbcFullList.csv';
const HKEX_WARRANT_URL = 'https://www.hkex.com.hk/eng/dwrc/search/dwFullList.csv';
const HKEX_HISTORY_URL = 'https://www.hkex.com.hk/eng/cbbc/download/CBBC';
const HKEX_WARRANT_HISTORY_URL = 'https://www.hkex.com.hk/eng/dwrc/download/DW';

const REQUEST_TIMEOUT = 30000; // 30s

// ========== 数据加载状态（供前端轮询查询） ==========
export interface LoadingStatus {
  cbbc: 'idle' | 'checking-cache' | 'reading-local' | 'parsing' | 'downloading' | 'done' | 'error';
  warrant: 'idle' | 'checking-cache' | 'reading-local' | 'parsing' | 'downloading' | 'done' | 'error';
  cbbcDetail?: string;
  warrantDetail?: string;
}

const loadingStatus: LoadingStatus = {
  cbbc: 'idle',
  warrant: 'idle',
};

/** 获取当前数据加载状态 */
export function getLoadingStatus(): LoadingStatus {
  return { ...loadingStatus };
}

// ========== 内存缓存（解析后的产品数据） ==========
interface MemoryCache {
  products: DerivativeProduct[];
  date: string;
  stale: boolean;
  loadedAt: number; // 加载时间戳
}

let cbbcMemoryCache: MemoryCache | null = null;
let warrantMemoryCache: MemoryCache | null = null;

/** 内存缓存有效期：30 分钟 */
const MEMORY_CACHE_TTL_MS = 30 * 60 * 1000;

/**
 * 让出事件循环 — 将 CPU 密集的同步解析包装为微任务
 * 避免 CSV 解析（同步遍历数千行）阻塞其他请求的响应
 */
function yieldToEventLoop(): Promise<void> {
  return new Promise(resolve => setImmediate(resolve));
}

/**
 * 检查内存缓存是否有效
 */
function isMemoryCacheValid(cache: MemoryCache | null): boolean {
  if (!cache) return false;
  return (Date.now() - cache.loadedAt) < MEMORY_CACHE_TTL_MS;
}

// ========== 并发锁：防止多个请求同时触发下载 ==========
//
// 关键设计：当多个请求同时到达（如前端 Promise.all 并发 CBBC + Warrant），
// 第一个请求开始加载数据，后续请求复用同一个 Promise，而不是各自独立下载。
// 这避免了：
//   1. 同一类型数据被重复下载
//   2. Node.js 事件循环被多个并发 CSV 解析阻塞

let cbbcLoadingPromise: Promise<{
  products: DerivativeProduct[];
  stale: boolean;
  date: string;
  warnings: string[];
}> | null = null;

let warrantLoadingPromise: Promise<{
  products: DerivativeProduct[];
  stale: boolean;
  date: string;
  warnings: string[];
}> | null = null;

/**
 * 从 HKEX 获取 CSV 数据
 */
async function fetchCSV(url: string): Promise<Buffer> {
  const response = await axios.get(url, {
    responseType: 'arraybuffer',
    timeout: REQUEST_TIMEOUT,
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      'Accept': 'text/csv,application/csv,text/plain,*/*',
    },
  });
  return Buffer.from(response.data);
}

// ========== CBBC ==========

/**
 * 获取 CBBC 完整列表（内部实现，不带并发锁）
 *
 * 数据加载优先级：
 * 1. 内存缓存（30 分钟内有效） → 直接返回
 * 2. 本地 CSV 文件（两日内有效） → 解析到内存并返回
 * 3. 从 HKEX 下载 → 保存到本地 + 解析到内存并返回
 * 4. 本地过期 CSV 文件（降级） → 解析并标记 stale
 */
async function _fetchCBBCListInternal(): Promise<{
  products: DerivativeProduct[];
  stale: boolean;
  date: string;
  warnings: string[];
}> {
  // 1️⃣ 内存缓存命中
  if (isMemoryCacheValid(cbbcMemoryCache)) {
    loadingStatus.cbbc = 'done';
    loadingStatus.cbbcDetail = `内存缓存 ${cbbcMemoryCache!.products.length} 条`;
    console.error(`📦 CBBC 内存缓存命中 (${cbbcMemoryCache!.products.length} 条, 缓存日期: ${cbbcMemoryCache!.date})`);
    return { ...cbbcMemoryCache!, warnings: [] };
  }

  // 2️⃣ 本地 CSV 文件（两日内有效）
  loadingStatus.cbbc = 'checking-cache';
  loadingStatus.cbbcDetail = '检查本地缓存...';
  if (await isCacheValid('cbbc')) {
    loadingStatus.cbbc = 'reading-local';
    loadingStatus.cbbcDetail = '读取本地 CSV...';
    const cached = await readCache('cbbc');
    if (cached && cached.fresh) {
      console.error(`📂 CBBC 从本地 CSV 加载 (缓存日期: ${cached.date})`);
      loadingStatus.cbbc = 'parsing';
      loadingStatus.cbbcDetail = '解析 CBBC 数据...';
      // 让出事件循环再执行同步解析，避免阻塞其他请求
      await yieldToEventLoop();
      const { products, warnings } = parseCBBCcsv(cached.data);
      cbbcMemoryCache = { products, date: cached.date, stale: false, loadedAt: Date.now() };
      loadingStatus.cbbc = 'done';
      loadingStatus.cbbcDetail = `${products.length} 条记录`;
      console.error(`✅ CBBC 本地数据解析成功: ${products.length} 条记录`);
      return { products, stale: false, date: cached.date, warnings };
    }
  }

  // 3️⃣ 从 HKEX 下载最新数据
  try {
    loadingStatus.cbbc = 'downloading';
    loadingStatus.cbbcDetail = '正在从 HKEX 下载...';
    console.error(`🌐 CBBC 正在从 HKEX 下载最新数据...`);
    const buffer = await fetchCSV(HKEX_CBBC_URL);
    const date = await writeCache('cbbc', buffer);
    loadingStatus.cbbc = 'parsing';
    loadingStatus.cbbcDetail = '解析下载数据...';
    await yieldToEventLoop();
    const { products, warnings } = parseCBBCcsv(buffer);

    cbbcMemoryCache = { products, date, stale: false, loadedAt: Date.now() };
    loadingStatus.cbbc = 'done';
    loadingStatus.cbbcDetail = `${products.length} 条记录`;
    console.error(`✅ CBBC 数据下载成功: ${products.length} 条记录, 已保存到本地缓存`);

    return { products, stale: false, date, warnings };
  } catch (error) {
    console.error('❌ HKEX CBBC 端点请求失败:', (error as Error).message);

    // 4️⃣ 降级：使用本地过期 CSV（如果有）
    loadingStatus.cbbc = 'reading-local';
    loadingStatus.cbbcDetail = '尝试使用过期缓存...';
    const cached = await readCache('cbbc');
    if (cached) {
      loadingStatus.cbbc = 'parsing';
      loadingStatus.cbbcDetail = '解析过期缓存数据...';
      await yieldToEventLoop();
      const { products, warnings } = parseCBBCcsv(cached.data);
      cbbcMemoryCache = { products, date: cached.date, stale: true, loadedAt: Date.now() };
      loadingStatus.cbbc = 'done';
      loadingStatus.cbbcDetail = `过期缓存 ${products.length} 条`;
      console.error(`⚠️ 使用 CBBC 过期缓存数据 (${cached.date}): ${products.length} 条记录`);
      return { products, stale: true, date: cached.date, warnings };
    }

    // 完全无缓存可用
    loadingStatus.cbbc = 'error';
    loadingStatus.cbbcDetail = '无可用数据';
    throw new Error('HKEX 端点不可达且无本地缓存数据');
  }
}

/**
 * 获取 CBBC 完整列表（带并发锁）
 *
 * 多个并发请求会复用同一个 Promise，避免重复下载和解析。
 */
export async function fetchCBBCList(): Promise<{
  products: DerivativeProduct[];
  stale: boolean;
  date: string;
  warnings: string[];
}> {
  // 如果内存缓存有效，直接返回（不需要锁）
  if (isMemoryCacheValid(cbbcMemoryCache)) {
    return { ...cbbcMemoryCache!, warnings: [] };
  }

  // 并发锁：如果已有一个请求在加载中，复用其 Promise
  if (cbbcLoadingPromise) {
    console.error(`🔒 CBBC 复用进行中的加载 Promise`);
    return cbbcLoadingPromise;
  }

  // 创建加载 Promise 并存储
  cbbcLoadingPromise = _fetchCBBCListInternal().finally(() => {
    cbbcLoadingPromise = null; // 加载完成后释放锁
  });

  return cbbcLoadingPromise;
}

// ========== Warrant ==========

/**
 * 获取窝轮完整列表（内部实现，不带并发锁）
 */
async function _fetchWarrantListInternal(): Promise<{
  products: DerivativeProduct[];
  stale: boolean;
  date: string;
  warnings: string[];
}> {
  // 1️⃣ 内存缓存命中
  if (isMemoryCacheValid(warrantMemoryCache)) {
    loadingStatus.warrant = 'done';
    loadingStatus.warrantDetail = `内存缓存 ${warrantMemoryCache!.products.length} 条`;
    console.error(`📦 Warrant 内存缓存命中 (${warrantMemoryCache!.products.length} 条, 缓存日期: ${warrantMemoryCache!.date})`);
    return { ...warrantMemoryCache!, warnings: [] };
  }

  // 2️⃣ 本地 CSV 文件（两日内有效）
  loadingStatus.warrant = 'checking-cache';
  loadingStatus.warrantDetail = '检查本地缓存...';
  if (await isCacheValid('warrant')) {
    loadingStatus.warrant = 'reading-local';
    loadingStatus.warrantDetail = '读取本地 CSV...';
    const cached = await readCache('warrant');
    if (cached && cached.fresh) {
      console.error(`📂 Warrant 从本地 CSV 加载 (缓存日期: ${cached.date})`);
      loadingStatus.warrant = 'parsing';
      loadingStatus.warrantDetail = '解析 Warrant 数据...';
      await yieldToEventLoop();
      const { products, warnings } = parseWarrantCSV(cached.data);
      warrantMemoryCache = { products, date: cached.date, stale: false, loadedAt: Date.now() };
      loadingStatus.warrant = 'done';
      loadingStatus.warrantDetail = `${products.length} 条记录`;
      console.error(`✅ Warrant 本地数据解析成功: ${products.length} 条记录`);
      return { products, stale: false, date: cached.date, warnings };
    }
  }

  // 3️⃣ 从 HKEX 下载最新数据
  try {
    loadingStatus.warrant = 'downloading';
    loadingStatus.warrantDetail = '正在从 HKEX 下载...';
    console.error(`🌐 Warrant 正在从 HKEX 下载最新数据...`);
    const buffer = await fetchCSV(HKEX_WARRANT_URL);
    const date = await writeCache('warrant', buffer);
    loadingStatus.warrant = 'parsing';
    loadingStatus.warrantDetail = '解析下载数据...';
    await yieldToEventLoop();
    const { products, warnings } = parseWarrantCSV(buffer);

    warrantMemoryCache = { products, date, stale: false, loadedAt: Date.now() };
    loadingStatus.warrant = 'done';
    loadingStatus.warrantDetail = `${products.length} 条记录`;
    console.error(`✅ Warrant 数据下载成功: ${products.length} 条记录, 已保存到本地缓存`);

    return { products, stale: false, date, warnings };
  } catch (error) {
    console.error('❌ HKEX Warrant 端点请求失败:', (error as Error).message);

    // 4️⃣ 降级：使用本地过期 CSV（如果有）
    loadingStatus.warrant = 'reading-local';
    loadingStatus.warrantDetail = '尝试使用过期缓存...';
    const cached = await readCache('warrant');
    if (cached) {
      loadingStatus.warrant = 'parsing';
      loadingStatus.warrantDetail = '解析过期缓存数据...';
      await yieldToEventLoop();
      const { products, warnings } = parseWarrantCSV(cached.data);
      warrantMemoryCache = { products, date: cached.date, stale: true, loadedAt: Date.now() };
      loadingStatus.warrant = 'done';
      loadingStatus.warrantDetail = `过期缓存 ${products.length} 条`;
      console.error(`⚠️ 使用 Warrant 过期缓存数据 (${cached.date}): ${products.length} 条记录`);
      return { products, stale: true, date: cached.date, warnings };
    }

    loadingStatus.warrant = 'error';
    loadingStatus.warrantDetail = '无可用数据';
    throw new Error('HKEX 端点不可达且无本地缓存数据');
  }
}

/**
 * 获取窝轮完整列表（带并发锁）
 */
export async function fetchWarrantList(): Promise<{
  products: DerivativeProduct[];
  stale: boolean;
  date: string;
  warnings: string[];
}> {
  // 如果内存缓存有效，直接返回
  if (isMemoryCacheValid(warrantMemoryCache)) {
    return { ...warrantMemoryCache!, warnings: [] };
  }

  // 并发锁
  if (warrantLoadingPromise) {
    console.error(`🔒 Warrant 复用进行中的加载 Promise`);
    return warrantLoadingPromise;
  }

  warrantLoadingPromise = _fetchWarrantListInternal().finally(() => {
    warrantLoadingPromise = null;
  });

  return warrantLoadingPromise;
}

// ========== 强制从 HKEX 下载（跳过所有缓存） ==========

/**
 * 强制从 HKEX 下载最新 CBBC 数据，跳过内存缓存和本地文件缓存
 */
export async function forceDownloadCBBC(): Promise<{ products: DerivativeProduct[]; date: string }> {
  console.error(`🌐 [强制下载] CBBC 正在从 HKEX 下载最新数据...`);
  const buffer = await fetchCSV(HKEX_CBBC_URL);
  const date = await writeCache('cbbc', buffer);
  const { products } = parseCBBCcsv(buffer);
  // 更新内存缓存
  cbbcMemoryCache = { products, date, stale: false, loadedAt: Date.now() };
  console.error(`✅ [强制下载] CBBC 下载成功: ${products.length} 条记录, 日期: ${date}`);
  return { products, date };
}

/**
 * 强制从 HKEX 下载最新 Warrant 数据，跳过内存缓存和本地文件缓存
 */
export async function forceDownloadWarrant(): Promise<{ products: DerivativeProduct[]; date: string }> {
  console.error(`🌐 [强制下载] Warrant 正在从 HKEX 下载最新数据...`);
  const buffer = await fetchCSV(HKEX_WARRANT_URL);
  const date = await writeCache('warrant', buffer);
  const { products } = parseWarrantCSV(buffer);
  // 更新内存缓存
  warrantMemoryCache = { products, date, stale: false, loadedAt: Date.now() };
  console.error(`✅ [强制下载] Warrant 下载成功: ${products.length} 条记录, 日期: ${date}`);
  return { products, date };
}

// ========== CBBC 历史 ==========

/**
 * 获取 CBBC 历史月度数据
 */
export async function fetchCBBCHistory(month: string): Promise<{
  products: DerivativeProduct[];
  warnings: string[];
}> {
  const cacheDir = getHistoryCachePath(month);

  // 检查缓存
  if (await isHistoryCacheValid(month)) {
    const csvFiles = (await fs.readdir(cacheDir)).filter(f => f.endsWith('.csv'));
    let allProducts: DerivativeProduct[] = [];
    let allWarnings: string[] = [];

    for (const file of csvFiles) {
      const buffer = await fs.readFile(path.join(cacheDir, file));
      const { products, warnings } = parseCBBCcsv(buffer);
      allProducts = allProducts.concat(products);
      allWarnings = allWarnings.concat(warnings);
    }

    return { products: allProducts, warnings: allWarnings };
  }

  // 下载 ZIP
  const url = `${HKEX_HISTORY_URL}${month}.zip`;
  const response = await axios.get(url, {
    responseType: 'arraybuffer',
    timeout: 60000,
  });

  // 解压
  await fs.mkdir(cacheDir, { recursive: true });

  const zip = new AdmZip(Buffer.from(response.data));
  zip.extractAllTo(cacheDir, true);

  // 解析所有 CSV
  const csvFiles = (await fs.readdir(cacheDir)).filter(f => f.endsWith('.csv'));
  let allProducts: DerivativeProduct[] = [];
  let allWarnings: string[] = [];

  for (const file of csvFiles) {
    const buffer = await fs.readFile(path.join(cacheDir, file));
    const { products, warnings } = parseCBBCcsv(buffer);
    allProducts = allProducts.concat(products);
    allWarnings = allWarnings.concat(warnings);
  }

  return { products: allProducts, warnings: allWarnings };
}

// ========== Warrant 历史 ==========

/**
 * 获取窝轮历史月度数据
 */
export async function fetchWarrantHistory(month: string): Promise<{
  products: DerivativeProduct[];
  warnings: string[];
}> {
  const cacheDir = getWarrantHistoryCachePath(month);

  // 检查缓存
  if (await isWarrantHistoryCacheValid(month)) {
    const csvFiles = (await fs.readdir(cacheDir)).filter(f => f.endsWith('.csv'));
    let allProducts: DerivativeProduct[] = [];
    let allWarnings: string[] = [];

    for (const file of csvFiles) {
      const buffer = await fs.readFile(path.join(cacheDir, file));
      const { products, warnings } = parseWarrantCSV(buffer);
      allProducts = allProducts.concat(products);
      allWarnings = allWarnings.concat(warnings);
    }

    return { products: allProducts, warnings: allWarnings };
  }

  // 下载 ZIP
  const url = `${HKEX_WARRANT_HISTORY_URL}${month}.zip`;
  const response = await axios.get(url, {
    responseType: 'arraybuffer',
    timeout: 60000,
  });

  // 解压
  await fs.mkdir(cacheDir, { recursive: true });

  const zip = new AdmZip(Buffer.from(response.data));
  zip.extractAllTo(cacheDir, true);

  // 解析所有 CSV
  const csvFiles = (await fs.readdir(cacheDir)).filter(f => f.endsWith('.csv'));
  let allProducts: DerivativeProduct[] = [];
  let allWarnings: string[] = [];

  for (const file of csvFiles) {
    const buffer = await fs.readFile(path.join(cacheDir, file));
    const { products, warnings } = parseWarrantCSV(buffer);
    allProducts = allProducts.concat(products);
    allWarnings = allWarnings.concat(warnings);
  }

  return { products: allProducts, warnings: allWarnings };
}

/**
 * 获取所有可用正股列表（从内存缓存或最新数据中提取）
 */
export async function fetchUnderlyings(): Promise<{
  code: string;
  productCount: number;
  cbbcCount: number;
  warrantCount: number;
}[]> {
  const [cbbcResult, warrantResult] = await Promise.all([
    fetchCBBCList(),
    fetchWarrantList(),
  ]);

  const underlyingMap = new Map<string, { cbbcCount: number; warrantCount: number }>();

  for (const p of cbbcResult.products) {
    const existing = underlyingMap.get(p.underlying) || { cbbcCount: 0, warrantCount: 0 };
    existing.cbbcCount++;
    underlyingMap.set(p.underlying, existing);
  }

  for (const p of warrantResult.products) {
    const existing = underlyingMap.get(p.underlying) || { cbbcCount: 0, warrantCount: 0 };
    existing.warrantCount++;
    underlyingMap.set(p.underlying, existing);
  }

  return Array.from(underlyingMap.entries())
    .map(([code, counts]) => ({
      code,
      productCount: counts.cbbcCount + counts.warrantCount,
      cbbcCount: counts.cbbcCount,
      warrantCount: counts.warrantCount,
    }))
    .sort((a, b) => b.productCount - a.productCount);
}

