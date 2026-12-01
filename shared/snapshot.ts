import { DerivativeProduct } from './types';

export type SnapshotDetailsStatus = 'verified' | 'embedded' | 'missing' | 'unavailable';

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
  detailsStatus?: SnapshotDetailsStatus;
  missingReason?: string;
}
