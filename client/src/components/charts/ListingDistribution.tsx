import React from 'react';
import { ListingDateDistributionItem, DerivativeProduct } from '@shared/types';
import ListingDistributionWarrant from './ListingDistributionWarrant';
import ListingDistributionCBBC from './ListingDistributionCBBC';
import CollapsibleChart from './CollapsibleChart';

interface ListingDistributionProps {
  data: ListingDateDistributionItem[];
  products?: DerivativeProduct[];
  loading?: boolean;
  underlying?: string | null;
  osPctMin?: number;
  osPctMax?: number;
}

/**
 * 发行统计 · 容器组件
 * 窝轮发行统计图在上、牛熊证发行统计图在下
 */
const ListingDistribution: React.FC<ListingDistributionProps> = ({ data, products = [], loading = false, underlying = null, osPctMin = 0, osPctMax = 100 }) => {
  return (
    <div className="flex flex-col gap-3">
      <CollapsibleChart title="窝轮发行统计" storageKey="listing-warrant">
        <ListingDistributionWarrant data={data} products={products} loading={loading} underlying={underlying} osPctMin={osPctMin} osPctMax={osPctMax} />
      </CollapsibleChart>
      <CollapsibleChart title="牛熊证发行统计" storageKey="listing-cbbc">
        <ListingDistributionCBBC data={data} products={products} loading={loading} underlying={underlying} osPctMin={osPctMin} osPctMax={osPctMax} />
      </CollapsibleChart>
    </div>
  );
};

export default ListingDistribution;
