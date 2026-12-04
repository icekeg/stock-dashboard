import React, { useEffect, useState } from 'react';
import * as echarts from 'echarts';
import { ExpiryDistributionItem, DerivativeProduct } from '@shared/types';
import type { UnderlyingPricePoint } from '../../services/api';
import { fetchCacheDates } from '../../services/api';
import ExpiryDistributionWarrant from './ExpiryDistributionWarrant';
import ExpiryDistributionCBBC from './ExpiryDistributionCBBC';
import CollapsibleChart from './CollapsibleChart';
import HistoricalExpiryWarrantChart from './HistoricalExpiryWarrantChart';
import { EXPIRY_DISTRIBUTION_GROUP } from './expiryDistribution.shared';

interface ExpiryDistributionProps {
  data: ExpiryDistributionItem[];
  products?: DerivativeProduct[];
  loading?: boolean;
  underlying?: string | null;
  selectedDate?: string;
  onDateChange?: (date: string) => void | Promise<void>;
  historyError?: string;
  underlyingPrices?: UnderlyingPricePoint[];
  historicalRefreshKey?: number;
  onSyncHistoricalExpiry?: () => void | Promise<void>;
  historicalSyncing?: boolean;
  historicalSyncMessage?: string;
}

/**
 * 到期分布曲线 · 容器组件
 * - 自身不渲染任何 ECharts 实例，仅负责：
 *   1) 将数据透传给窝轮 / CBBC 两个子组件
 *   2) flex 纵向布局，窝轮图与 CBBC 图各占 50%，中间留间隙
 *   3) 通过 echarts.connect(EXPIRY_DISTRIBUTION_GROUP) 实现跨实例 axisPointer/tooltip 联动
 *      卸载时 disconnect，处理 React StrictMode 双挂载幂等性
 */
const ExpiryDistribution: React.FC<ExpiryDistributionProps> = ({
  data, products = [], loading = false, underlying = null, selectedDate = 'live', onDateChange, historyError, underlyingPrices = [], historicalRefreshKey = 0,
  onSyncHistoricalExpiry, historicalSyncing = false, historicalSyncMessage = '',
}) => {
  const [cacheDates, setCacheDates] = useState<string[]>([]);
  useEffect(() => {
    if (!underlying) {
      setCacheDates([]);
      return;
    }
    fetchCacheDates().then(result => setCacheDates(result.dates)).catch(() => setCacheDates([]));
  }, [underlying]);
  useEffect(() => {
    echarts.connect(EXPIRY_DISTRIBUTION_GROUP);
    return () => {
      echarts.disconnect(EXPIRY_DISTRIBUTION_GROUP);
    };
  }, []);

  return (
    <div className="flex flex-col gap-3">
      <CollapsibleChart
        title="窝轮到期分布曲线"
        storageKey="expiry-warrant"
        headerActions={<div className="flex items-center gap-2 text-xs text-slate-300">
        <label htmlFor="expiry-distribution-date">数据日期</label>
        <select
          id="expiry-distribution-date"
          value={selectedDate}
          disabled={!underlying || loading || !onDateChange}
          onChange={event => { void onDateChange?.(event.target.value); }}
          className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-xs text-slate-200 max-w-[180px]"
        >
          <option value="live">实时数据</option>
          {cacheDates.map(date => <option key={date} value={date}>{date}</option>)}
        </select>
        {selectedDate !== 'live' && <span className="text-amber-300">历史缓存</span>}
        {historyError && <span className="text-red-300">{historyError}</span>}
      </div>}
      >
        <ExpiryDistributionWarrant data={data} products={products} loading={loading} underlyingPrices={underlyingPrices} />
      </CollapsibleChart>
      <HistoricalExpiryWarrantChart
        underlying={underlying}
        refreshKey={historicalRefreshKey}
        onSync={onSyncHistoricalExpiry}
        syncing={historicalSyncing}
        syncMessage={historicalSyncMessage}
      />
      {/* 牛熊证图：8 系列（牛/熊拆分） */}
      <CollapsibleChart title="牛熊证到期分布曲线" storageKey="expiry-cbbc">
        <ExpiryDistributionCBBC data={data} products={products} loading={loading} />
      </CollapsibleChart>
    </div>
  );
};

export default ExpiryDistribution;
