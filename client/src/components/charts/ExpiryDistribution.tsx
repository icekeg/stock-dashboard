import React, { useEffect } from 'react';
import * as echarts from 'echarts';
import { ExpiryDistributionItem, DerivativeProduct } from '@shared/types';
import ExpiryDistributionWarrant from './ExpiryDistributionWarrant';
import ExpiryDistributionCBBC from './ExpiryDistributionCBBC';
import CollapsibleChart from './CollapsibleChart';
import { EXPIRY_DISTRIBUTION_GROUP } from './expiryDistribution.shared';

interface ExpiryDistributionProps {
  data: ExpiryDistributionItem[];
  products?: DerivativeProduct[];
  loading?: boolean;
}

/**
 * 到期分布曲线 · 容器组件
 * - 自身不渲染任何 ECharts 实例，仅负责：
 *   1) 将数据透传给窝轮 / CBBC 两个子组件
 *   2) flex 纵向布局，窝轮图与 CBBC 图各占 50%，中间留间隙
 *   3) 通过 echarts.connect(EXPIRY_DISTRIBUTION_GROUP) 实现跨实例 axisPointer/tooltip 联动
 *      卸载时 disconnect，处理 React StrictMode 双挂载幂等性
 */
const ExpiryDistribution: React.FC<ExpiryDistributionProps> = ({ data, products = [], loading = false }) => {
  useEffect(() => {
    echarts.connect(EXPIRY_DISTRIBUTION_GROUP);
    return () => {
      echarts.disconnect(EXPIRY_DISTRIBUTION_GROUP);
    };
  }, []);

  return (
    <div className="flex flex-col gap-3">
      {/* 窝轮图：8 系列 */}
      <CollapsibleChart title="窝轮到期分布曲线" storageKey="expiry-warrant">
        <ExpiryDistributionWarrant data={data} products={products} loading={loading} />
      </CollapsibleChart>
      {/* 牛熊证图：8 系列（牛/熊拆分） */}
      <CollapsibleChart title="牛熊证到期分布曲线" storageKey="expiry-cbbc">
        <ExpiryDistributionCBBC data={data} products={products} loading={loading} />
      </CollapsibleChart>
    </div>
  );
};

export default ExpiryDistribution;
