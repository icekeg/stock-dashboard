import fs from 'fs/promises';
import fsSync from 'fs';
import path from 'path';
import { hongKongDateString } from '../../../shared/date';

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
const CACHE_DIR = path.join(PROJECT_ROOT, 'data/cache');

export function getDailyCachePath(type: 'cbbc' | 'warrant', date: string): string {
  return path.join(CACHE_DIR, `${type}_${date}.csv`);
}

export async function getDailyCacheDates(): Promise<string[]> {
  await ensureCacheDir();
  const files = await fs.readdir(CACHE_DIR);
  const cbbc = new Set<string>();
  const warrant = new Set<string>();
  for (const file of files) {
    const cbbcMatch = file.match(/^cbbc_(\d{4}-\d{2}-\d{2})\.csv$/);
    if (cbbcMatch) cbbc.add(cbbcMatch[1]);
    const warrantMatch = file.match(/^warrant_(\d{4}-\d{2}-\d{2})\.csv$/);
    if (warrantMatch) warrant.add(warrantMatch[1]);
  }
  return [...cbbc].filter(date => warrant.has(date)).sort();
}

/** 缓存有效期：2 天（毫秒） */
const CACHE_TTL_MS = 2 * 24 * 60 * 60 * 1000;

/**
 * 确保缓存目录存在（同步 — 仅启动时调用一次）
 */
function ensureCacheDirSync(): void {
  if (!fsSync.existsSync(CACHE_DIR)) {
    fsSync.mkdirSync(CACHE_DIR, { recursive: true });
  }
}

// 启动时确保目录存在
ensureCacheDirSync();

/**
 * 确保缓存目录存在（异步）
 */
async function ensureCacheDir(): Promise<void> {
  try {
    await fs.access(CACHE_DIR);
  } catch {
    await fs.mkdir(CACHE_DIR, { recursive: true });
  }
}

/**
 * 获取指定类型的所有缓存文件，按日期降序排列
 */
async function getCacheFiles(type: string): Promise<{ filename: string; date: string; fullPath: string }[]> {
  await ensureCacheDir();
  const files = await fs.readdir(CACHE_DIR);
  return files
    .filter(f => f.startsWith(`${type}_`) && f.endsWith('.csv'))
    .map(f => {
      const dateMatch = f.match(/(\d{4}-\d{2}-\d{2})/);
      return {
        filename: f,
        date: dateMatch ? dateMatch[1] : '',
        fullPath: path.join(CACHE_DIR, f),
      };
    })
    .filter(f => f.date !== '')
    .sort((a, b) => b.date.localeCompare(a.date)); // 最新日期在前
}

/**
 * 检查缓存文件是否在两日有效期内
 * 基于文件的修改时间（mtime）判断
 */
async function isFileWithinTTL(filePath: string): Promise<boolean> {
  try {
    const stat = await fs.stat(filePath);
    const age = Date.now() - stat.mtimeMs;
    return age < CACHE_TTL_MS;
  } catch {
    return false;
  }
}

/**
 * 读取本地缓存数据（异步，优先使用两日内有效的最新文件）
 * @returns Buffer + 日期 + 是否新鲜，或 null（无缓存文件）
 */
export async function readCache(type: string): Promise<{ data: Buffer; date: string; fresh: boolean } | null> {
  const files = await getCacheFiles(type);

  if (files.length === 0) return null;

  const latest = files[0];
  const isFresh = await isFileWithinTTL(latest.fullPath);

  // 即使过期也返回数据（作为降级），通过 fresh 标记区分
  const data = await fs.readFile(latest.fullPath);
  return {
    data,
    date: latest.date,
    fresh: isFresh,
  };
}

/**
 * 写入缓存数据到本地文件（异步）
 * 文件名包含当天日期，写入后可被后续请求直接读取
 */
export async function writeCache(type: string, data: Buffer): Promise<string> {
  await ensureCacheDir();
  const today = hongKongDateString();
  const cachePath = path.join(CACHE_DIR, `${type}_${today}.csv`);
  await fs.writeFile(cachePath, data);

  return today;
}

/**
 * 检查是否有两日内有效的本地缓存（异步）
 */
export async function isCacheValid(type: string): Promise<boolean> {
  const files = await getCacheFiles(type);
  if (files.length === 0) return false;
  return isFileWithinTTL(files[0].fullPath);
}

/**
 * 检查今天日期的缓存文件是否存在（严格按日期判断，不用 TTL）
 */
export async function hasTodayCache(type: string): Promise<boolean> {
  const today = hongKongDateString();
  const files = await getCacheFiles(type);
  return files.some(f => f.date === today);
}

/**
 * 获取 CBBC 历史月度 ZIP 缓存路径
 */
export function getHistoryCachePath(month: string): string {
  return path.join(CACHE_DIR, `cbbc_history_${month}`);
}

/** 检查 CBBC 历史月度缓存是否存在。 */
export async function isHistoryCacheValid(month: string): Promise<boolean> {
  const dir = getHistoryCachePath(month);
  try {
    const files = await fs.readdir(dir);
    return files.some(f => f.endsWith('.csv'));
  } catch {
    return false;
  }
}

/**
 * 获取窝轮历史月度 ZIP 缓存路径
 */
export function getWarrantHistoryCachePath(month: string): string {
  return path.join(CACHE_DIR, `warrant_history_${month}`);
}

/** 检查窝轮历史月度缓存是否存在。 */
export async function isWarrantHistoryCacheValid(month: string): Promise<boolean> {
  const dir = getWarrantHistoryCachePath(month);
  try {
    const files = await fs.readdir(dir);
    return files.some(f => f.endsWith('.csv'));
  } catch {
    return false;
  }
}

