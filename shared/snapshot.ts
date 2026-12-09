import { DerivativeProduct } from './types';

export type SnapshotDetailsStatus = 'verified' | 'embedded' | 'missing' | 'unavailable' | 'legacy' | 'mismatch';

export interface ChartSnapshotPayload<T = any> {
  snapshotVersion?: number;
  chartType?: string;
  underlying?: string;
  timestamp?: string;
  label?: string;
  osPctMin?: number;
  osPctMax?: number;
  data: T[];
  products?: DerivativeProduct[];
  productArchive?: string;
  productCount?: number;
  sourceCacheDate?: string;
  dataDates?: { cbbc: string; warrant: string };
  detailsStatus?: SnapshotDetailsStatus;
  missingReason?: string;
}

/** A missing payload means live mode; historical failures must not use live products. */
export function snapshotDetailsMessage(snapshot: Pick<ChartSnapshotPayload, 'detailsStatus' | 'snapshotVersion' | 'missingReason'> | null): string | null {
  if (!snapshot) return null;
  if (snapshot.detailsStatus === 'verified' || snapshot.detailsStatus === 'embedded') return null;
  if (snapshot.detailsStatus === 'mismatch' || snapshot.missingReason?.includes('重算结果')) return '历史缓存重算结果与快照统计不一致，无法显示产品明细';
  if (snapshot.detailsStatus === 'missing') return '历史缓存缺失，无法显示产品明细';
  if (snapshot.detailsStatus === 'legacy' || snapshot.snapshotVersion !== 2) return '旧格式快照尚未关联产品明细，请先修复历史快照';
  return '共享历史产品归档不可用，无法显示产品明细';
}
