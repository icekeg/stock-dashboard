import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as echarts from 'echarts';
import { StrikePriceDistributionItem, DerivativeProduct, ProductType, ProductCategory, TYPE_COLORS } from '@shared/types';
import { ChartSnapshotPayload, snapshotDetailsMessage } from '@shared/snapshot';
import ProductDetailModal from '../modals/ProductDetailModal';
import SnapshotToolbar from './SnapshotToolbar';
import { readSeriesVisibility, writeSeriesVisibility } from './seriesVisibility';
import {
  BAR_SERIES_INTERACTION,
  CategoryZoomRange,
  extractCategoryZoom,
  getCategoryDataZoom,
  getCategoryZoomFromChart,
  OVERLAY_LINE_INTERACTION,
  resolveCategoryIndex,
  resolveCategoryZoom,
  writeCategoryZoom,
} from './categoryChartUtils';

interface StrikePriceDistributionProps {
  data: StrikePriceDistributionItem[];
  products?: DerivativeProduct[];
  underlying?: string | null;
  osPctMin?: number;
  osPctMax?: number;
  loading?: boolean;
}

function formatQty(value: number): string {
  if (value >= 1e8) return `${(value / 1e8).toFixed(2)}亿`;
  if (value >= 1e4) return `${(value / 1e4).toFixed(0)}万`;
  return Math.round(value).toLocaleString('zh-CN');
}

/** seriesName → ProductType 映射（仅 bar 系列用于弹框） */
const SERIES_TYPE_MAP: Record<string, { type: ProductType; category: ProductCategory; label: string }> = {
  '牛证数量': { type: 'bull', category: 'cbbc', label: '牛证' },
  '熊证数量': { type: 'bear', category: 'cbbc', label: '熊证' },
  '认购轮数量': { type: 'call', category: 'warrant', label: '认购证' },
  '认沽轮数量': { type: 'put', category: 'warrant', label: '认沽证' },
};

interface SeriesMeta {
  key: string;
  name: string;
  color: string;
  icon: 'bar' | 'line';
}

const SERIES_META: SeriesMeta[] = [
  { key: 'bullCount', name: '牛证数量', color: TYPE_COLORS.bull, icon: 'bar' },
  { key: 'bearCount', name: '熊证数量', color: TYPE_COLORS.bear, icon: 'bar' },
  { key: 'callCount', name: '认购轮数量', color: TYPE_COLORS.call, icon: 'bar' },
  { key: 'putCount', name: '认沽轮数量', color: TYPE_COLORS.put, icon: 'bar' },
  { key: 'callStreetQtyShares', name: '购轮街货(正股数)', color: '#fb923c', icon: 'line' },
  { key: 'putStreetQtyShares', name: '沽轮街货(正股数)', color: '#a78bfa', icon: 'line' },
];

const StrikePriceDistribution: React.FC<StrikePriceDistributionProps> = ({ data, products = [], underlying = null, osPctMin = 0, osPctMax = 100, loading = false }) => {
  const chartRef = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<echarts.ECharts>();
  const zoomRangeRef = useRef<CategoryZoomRange>();

  // 快照数据
  const [snapshotPayload, setSnapshotPayload] = useState<ChartSnapshotPayload<StrikePriceDistributionItem> | null>(null);
  const snapshotProducts = snapshotPayload ? snapshotPayload.products ?? [] : products;
  const effectiveData = snapshotPayload?.data || data;
  const categoryLabels = effectiveData.map(d => d.rangeLabel);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalTitle, setModalTitle] = useState('');
  const [modalProducts, setModalProducts] = useState<DerivativeProduct[]>([]);
  const [modalCategory, setModalCategory] = useState<ProductCategory>('warrant');

  const [visibility, setVisibility] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    for (const s of SERIES_META) init[s.key] = true;
    return readSeriesVisibility('strikeprice', init);
  });

  const toggleSeries = useCallback((key: string) => {
    setVisibility(prev => {
      const next = { ...prev, [key]: !prev[key] };
      writeSeriesVisibility('strikeprice', next);
      return next;
    });
  }, []);

  useEffect(() => {
    if (!chartRef.current) return;

    if (!instanceRef.current) {
      instanceRef.current = echarts.init(chartRef.current);
    }

    const chart = instanceRef.current;
    const currentZoom = getCategoryZoomFromChart(chart, categoryLabels.length);
    const zoomRange = resolveCategoryZoom(chart, 'strikeprice', categoryLabels.length, currentZoom || zoomRangeRef.current);
    zoomRangeRef.current = zoomRange;
    const handleDataZoom = (params: unknown) => {
      const next = extractCategoryZoom(params, categoryLabels.length);
      if (!next) return;
      zoomRangeRef.current = next;
      writeCategoryZoom('strikeprice', next);
    };
    chart.off('datazoom');
    chart.on('datazoom', handleDataZoom);

    chart.off('click');
    chart.on('click', (params: any) => {
      if (params.componentType !== 'series') return;
      const mapping = SERIES_TYPE_MAP[params.seriesName];
      if (!mapping) return;
      const unavailableMessage = snapshotDetailsMessage(snapshotPayload);
      if (unavailableMessage) {
        setModalTitle(unavailableMessage);
        setModalProducts([]);
        setModalOpen(true);
        return;
      }
      const idx = resolveCategoryIndex(params, categoryLabels);
      if (idx === undefined || !effectiveData[idx]) return;
      const bin = effectiveData[idx];
      const filtered = snapshotProducts.filter(p =>
        p.type === mapping.type && p.strikePrice >= bin.rangeMin && p.strikePrice < bin.rangeMax
      );
      setModalTitle(`${mapping.label} · 行权价 ${bin.rangeLabel}`);
      setModalProducts(filtered);
      setModalCategory(mapping.category);
      setModalOpen(true);
    });

    if (loading) {
      chart.showLoading('default', { text: '加载中...', maskColor: 'rgba(15,23,42,0.8)' });
      return;
    }

    chart.hideLoading();

    if (effectiveData.length === 0) {
      chart.clear();
      return;
    }

    const v = visibility;
    const labels = categoryLabels;
    const emptyArr = effectiveData.map(() => 0);

    const option: echarts.EChartsOption = {
      title: {
        text: '行权价分布',
        left: 'center',
        textStyle: { fontSize: 14, fontWeight: 600, color: '#e2e8f0' },
      },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: 'rgba(30,41,59,0.95)',
        borderColor: '#475569',
        textStyle: { color: '#e2e8f0' },
        formatter: (params: any) => {
          const range = params[0]?.axisValue || '';
          let html = `<div style="font-weight:600;margin-bottom:4px">行权价: ${range}</div>`;
          let total = 0;
          for (const p of params) {
            if (p.value > 0) {
              const name: string = p.seriesName || '';
              if (name.includes('正股数')) {
                html += `${p.marker} ${name}: ${formatQty(p.value)}<br/>`;
              } else {
                html += `${p.marker} ${name}: ${p.value} 个<br/>`;
                total += p.value;
              }
            }
          }
          html += `<div style="margin-top:4px;padding-top:4px;border-top:1px solid #475569;font-weight:600">合计: ${total} 个</div>`;
          return html;
        },
      },
      legend: { show: false },
      grid: {
        left: 50,
        right: 70,
        top: 50,
        bottom: labels.length > 20 ? 58 : 30,
      },
      dataZoom: getCategoryDataZoom(labels.length, undefined, zoomRange),
      xAxis: {
        type: 'category',
        data: labels,
        axisLabel: { rotate: labels.length > 12 ? 45 : 0, fontSize: 10, color: '#94a3b8' },
        axisTick: { alignWithLabel: true },
        axisLine: { lineStyle: { color: '#475569' } },
      },
      yAxis: [
        {
          type: 'value',
          name: '产品数量',
          nameTextStyle: { fontSize: 11, color: '#94a3b8' },
          axisLabel: { fontSize: 10, color: '#94a3b8' },
          splitLine: { lineStyle: { type: 'dashed', color: '#334155' } },
          axisLine: { lineStyle: { color: '#475569' } },
        },
        {
          type: 'value',
          name: '街货(正股数)',
          nameTextStyle: { fontSize: 11, color: '#94a3b8' },
          axisLabel: { fontSize: 10, color: '#94a3b8', formatter: (val: number) => formatQty(val) },
          splitLine: { show: false },
          axisLine: { lineStyle: { color: '#fb923c' } },
        },
      ],
      series: [
        {
          ...BAR_SERIES_INTERACTION,
          name: '牛证数量',
          type: 'bar',
          stack: 'strike',
          data: v.bullCount ? effectiveData.map(d => d.bullCount) : emptyArr,
          itemStyle: { color: TYPE_COLORS.bull },
          barMaxWidth: 24,
        },
        {
          ...BAR_SERIES_INTERACTION,
          name: '认购轮数量',
          type: 'bar',
          stack: 'strike',
          data: v.callCount ? effectiveData.map(d => d.callCount) : emptyArr,
          itemStyle: { color: TYPE_COLORS.call },
          barMaxWidth: 24,
        },
        {
          ...BAR_SERIES_INTERACTION,
          name: '熊证数量',
          type: 'bar',
          stack: 'strike',
          data: v.bearCount ? effectiveData.map(d => d.bearCount) : emptyArr,
          itemStyle: { color: TYPE_COLORS.bear },
          barMaxWidth: 24,
        },
        {
          ...BAR_SERIES_INTERACTION,
          name: '认沽轮数量',
          type: 'bar',
          stack: 'strike',
          data: v.putCount ? effectiveData.map(d => d.putCount) : emptyArr,
          itemStyle: { color: TYPE_COLORS.put, borderRadius: [2, 2, 0, 0] },
          barMaxWidth: 24,
        },
        {
          ...OVERLAY_LINE_INTERACTION,
          name: '购轮街货(正股数)',
          type: 'line',
          yAxisIndex: 1,
          data: v.callStreetQtyShares ? effectiveData.map(d => Math.round(d.callStreetQtyShares)) : emptyArr,
          smooth: true,
          lineStyle: { color: '#fb923c', width: 2 },
          itemStyle: { color: '#fb923c' },
          symbol: 'circle',
          symbolSize: 4,
        },
        {
          ...OVERLAY_LINE_INTERACTION,
          name: '沽轮街货(正股数)',
          type: 'line',
          yAxisIndex: 1,
          data: v.putStreetQtyShares ? effectiveData.map(d => Math.round(d.putStreetQtyShares)) : emptyArr,
          smooth: true,
          lineStyle: { color: '#a78bfa', width: 2 },
          itemStyle: { color: '#a78bfa' },
          symbol: 'circle',
          symbolSize: 4,
        },
      ],
      animationDuration: 600,
      animationEasing: 'cubicOut',
    };

    chart.setOption(option, true);
  }, [effectiveData, loading, visibility, snapshotPayload, snapshotProducts]);

  useEffect(() => {
    const handleResize = () => instanceRef.current?.resize();
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      instanceRef.current?.dispose();
      instanceRef.current = undefined;
    };
  }, []);

  return (
    <div className="bg-slate-800 rounded-xl shadow-sm border border-slate-700 p-4 relative">
      <SnapshotToolbar
        chartType="strikeprice"
        underlying={underlying}
        osPctMin={osPctMin}
        osPctMax={osPctMax}
        currentData={data}
        currentProducts={products}
        onSnapshotLoaded={(snapshot) => setSnapshotPayload(snapshot as ChartSnapshotPayload<StrikePriceDistributionItem> | null)}
      />
      <div ref={chartRef} style={{ width: '100%', height: 380 }} />
      {!loading && effectiveData.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center text-slate-500 text-sm pointer-events-none">
          暂无数据
        </div>
      )}
      {/* checkbox 控制面板 */}
      {effectiveData.length > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 mt-3 pt-3 border-t border-slate-700">
          {SERIES_META.map(s => (
            <label key={s.key} className="flex items-center gap-1.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={visibility[s.key]}
                onChange={() => toggleSeries(s.key)}
                className="sr-only"
              />
              <span
                className="w-4 h-4 rounded border-2 flex items-center justify-center transition-colors"
                style={{
                  borderColor: s.color,
                  backgroundColor: visibility[s.key] ? s.color : 'transparent',
                }}
              >
                {visibility[s.key] && (
                  <svg className="w-2.5 h-2.5 text-white" viewBox="0 0 12 12" fill="none">
                    <path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </span>
              <span className="flex items-center gap-1">
                {s.icon === 'bar' ? (
                  <span className="inline-block w-3 h-2.5 rounded-sm" style={{ backgroundColor: visibility[s.key] ? s.color : '#475569' }} />
                ) : (
                  <span className="inline-block w-4 h-0" style={{ borderTop: `2px solid ${visibility[s.key] ? s.color : '#475569'}` }} />
                )}
                <span className="text-xs" style={{ color: visibility[s.key] ? '#e2e8f0' : '#64748b' }}>{s.name}</span>
              </span>
            </label>
          ))}
        </div>
      )}
      <ProductDetailModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={modalTitle}
        products={modalProducts}
        category={modalCategory}
      />
    </div>
  );
};

export default StrikePriceDistribution;
