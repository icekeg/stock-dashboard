import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as echarts from 'echarts';
import { ListingDateDistributionItem, DerivativeProduct, ProductType, ProductCategory } from '@shared/types';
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

interface Props {
  data: ListingDateDistributionItem[];
  products?: DerivativeProduct[];
  loading?: boolean;
  underlying?: string | null;
  osPctMin?: number;
  osPctMax?: number;
}

function formatQty(value: number): string {
  if (value >= 1e8) return `${(value / 1e8).toFixed(2)}亿`;
  if (value >= 1e4) return `${(value / 1e4).toFixed(0)}万`;
  return Math.round(value).toLocaleString('zh-CN');
}

function formatPrice(value: number): string {
  return value.toFixed(2);
}

interface SeriesMeta {
  key: string;
  name: string;
  color: string;
  icon: 'bar' | 'line' | 'dashed';
}

const SERIES_META: SeriesMeta[] = [
  { key: 'callCount', name: '认购证数量', color: '#f97316', icon: 'bar' },
  { key: 'putCount', name: '认沽证数量', color: '#8b5cf6', icon: 'bar' },
  { key: 'callIssueQtyShares', name: '购轮发行正股数', color: '#fb923c', icon: 'line' },
  { key: 'putIssueQtyShares', name: '沽轮发行正股数', color: '#a78bfa', icon: 'line' },
  { key: 'callIssuerWeightedStrike', name: '购轮券商加权行权价', color: '#ea580c', icon: 'dashed' },
  { key: 'putIssuerWeightedStrike', name: '沽轮券商加权行权价', color: '#7c3aed', icon: 'dashed' },
];

const ListingDistributionWarrant: React.FC<Props> = ({ data, products = [], loading = false, underlying = null, osPctMin = 0, osPctMax = 100 }) => {
  const chartRef = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<echarts.ECharts>();
  const zoomRangeRef = useRef<CategoryZoomRange>();

  // 快照状态
  const [snapshotPayload, setSnapshotPayload] = useState<ChartSnapshotPayload<ListingDateDistributionItem> | null>(null);
  const snapshotProducts = snapshotPayload ? snapshotPayload.products ?? [] : products;
  const effectiveData = snapshotPayload?.data || data;
  const categoryLabels = effectiveData.map(d => d.date);

  // 弹框状态
  const [modalOpen, setModalOpen] = useState(false);
  const [modalTitle, setModalTitle] = useState('');
  const [modalProducts, setModalProducts] = useState<DerivativeProduct[]>([]);

  const [visibility, setVisibility] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    for (const s of SERIES_META) init[s.key] = true;
    return readSeriesVisibility('listing-warrant', init);
  });

  const toggleSeries = useCallback((key: string) => {
    setVisibility(prev => {
      const next = { ...prev, [key]: !prev[key] };
      writeSeriesVisibility('listing-warrant', next);
      return next;
    });
  }, []);

  const isEmpty = effectiveData.every(d => d.callCount === 0 && d.putCount === 0);

  useEffect(() => {
    if (!chartRef.current || isEmpty) return;

    if (!instanceRef.current) {
      instanceRef.current = echarts.init(chartRef.current);
    }
    const chart = instanceRef.current;
    const currentZoom = getCategoryZoomFromChart(chart, categoryLabels.length);
    const zoomRange = resolveCategoryZoom(chart, 'listing-warrant', categoryLabels.length, currentZoom || zoomRangeRef.current);
    zoomRangeRef.current = zoomRange;
    const handleDataZoom = (params: unknown) => {
      const next = extractCategoryZoom(params, categoryLabels.length);
      if (!next) return;
      zoomRangeRef.current = next;
      writeCategoryZoom('listing-warrant', next);
    };
    chart.off('datazoom');
    chart.on('datazoom', handleDataZoom);

    // 柱子点击事件
    chart.off('click');
    chart.on('click', (params: any) => {
      if (params.componentType !== 'series' || params.seriesType !== 'bar') return;
      const sName: string = params.seriesName || '';
      let type: ProductType | null = null;
      let typeLabel = '';
      if (sName === '认购证数量') { type = 'call'; typeLabel = '认购证'; }
      else if (sName === '认沽证数量') { type = 'put'; typeLabel = '认沽证'; }
      if (!type) return;
      const unavailableMessage = snapshotDetailsMessage(snapshotPayload);
      if (unavailableMessage) {
        setModalTitle(unavailableMessage);
        setModalProducts([]);
        setModalOpen(true);
        return;
      }
      const idx = resolveCategoryIndex(params, categoryLabels);
      if (idx === undefined || !effectiveData[idx]) return;
      const date = effectiveData[idx].date;
      const filtered = snapshotProducts.filter(p => p.type === type && p.listingDate === date);
      setModalTitle(`${typeLabel} · 发行日 ${date}`);
      setModalProducts(filtered);
      setModalOpen(true);
    });

    const v = visibility;
    const dates = categoryLabels;
    const emptyArr = effectiveData.map(() => 0);

    const option: echarts.EChartsOption = {
      title: {
        text: '窝轮发行统计',
        left: 'center',
        textStyle: { fontSize: 14, fontWeight: 600, color: '#e2e8f0' },
      },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'cross' },
        backgroundColor: 'rgba(30,41,59,0.95)',
        borderColor: '#475569',
        textStyle: { color: '#e2e8f0', fontSize: 11 },
        formatter: (params: any) => {
          const date = params[0]?.axisValue || '';
          let html = `<div style="font-weight:600;margin-bottom:4px">${date}</div>`;
          for (const p of params) {
            if (p.value > 0 || p.value !== 0) {
              const name: string = p.seriesName || '';
              if (name.includes('正股数')) {
                html += `${p.marker} ${name}: ${formatQty(p.value)}<br/>`;
              } else if (name.includes('行权价')) {
                html += `${p.marker} ${name}: ${formatPrice(p.value)}<br/>`;
              } else {
                html += `${p.marker} ${name}: ${p.value} 个<br/>`;
              }
            }
          }
          return html;
        },
      },
      legend: { show: false },
      grid: { left: 50, right: 80, top: 50, bottom: dates.length > 20 ? 58 : 30 },
      dataZoom: getCategoryDataZoom(dates.length, undefined, zoomRange),
      xAxis: {
        type: 'category',
        data: dates,
        axisLabel: { rotate: dates.length > 15 ? 45 : 0, fontSize: 10, color: '#94a3b8' },
        axisLine: { lineStyle: { color: '#475569' } },
      },
      yAxis: [
        { type: 'value', name: '数量', nameTextStyle: { fontSize: 11, color: '#94a3b8' }, axisLabel: { fontSize: 10, color: '#94a3b8' }, splitLine: { lineStyle: { type: 'dashed', color: '#334155' } }, axisLine: { lineStyle: { color: '#475569' } } },
        { type: 'value', name: '发行正股数', nameTextStyle: { fontSize: 11, color: '#94a3b8' }, axisLabel: { fontSize: 10, color: '#94a3b8', formatter: (val: number) => formatQty(val) }, splitLine: { show: false }, axisLine: { lineStyle: { color: '#fb923c' } } },
        { type: 'value', name: '行权价', nameTextStyle: { fontSize: 11, color: '#94a3b8' }, axisLabel: { fontSize: 10, color: '#94a3b8' }, splitLine: { show: false }, axisLine: { lineStyle: { color: '#ea580c' } }, offset: 60 },
      ],
      series: [
        { ...BAR_SERIES_INTERACTION, name: '认购证数量', type: 'bar', stack: 'listing', data: v.callCount ? effectiveData.map(d => d.callCount) : emptyArr, itemStyle: { color: '#f97316' }, barMaxWidth: 20 },
        { ...BAR_SERIES_INTERACTION, name: '认沽证数量', type: 'bar', stack: 'listing', data: v.putCount ? effectiveData.map(d => d.putCount) : emptyArr, itemStyle: { color: '#8b5cf6', borderRadius: [2, 2, 0, 0] }, barMaxWidth: 20 },
        { ...OVERLAY_LINE_INTERACTION, name: '购轮发行正股数', type: 'line', yAxisIndex: 1, data: v.callIssueQtyShares ? effectiveData.map(d => Math.round(d.callIssueQtyShares)) : emptyArr, smooth: true, lineStyle: { color: '#fb923c', width: 2 }, itemStyle: { color: '#fb923c' }, symbol: 'circle', symbolSize: 4 },
        { ...OVERLAY_LINE_INTERACTION, name: '沽轮发行正股数', type: 'line', yAxisIndex: 1, data: v.putIssueQtyShares ? effectiveData.map(d => Math.round(d.putIssueQtyShares)) : emptyArr, smooth: true, lineStyle: { color: '#a78bfa', width: 2 }, itemStyle: { color: '#a78bfa' }, symbol: 'circle', symbolSize: 4 },
        { ...OVERLAY_LINE_INTERACTION, name: '购轮券商加权行权价', type: 'line', yAxisIndex: 2, data: v.callIssuerWeightedStrike ? effectiveData.map(d => +d.callIssuerWeightedStrike.toFixed(2)) : emptyArr, smooth: true, lineStyle: { color: '#ea580c', width: 2, type: 'dashed' }, itemStyle: { color: '#ea580c' }, symbol: 'triangle', symbolSize: 5 },
        { ...OVERLAY_LINE_INTERACTION, name: '沽轮券商加权行权价', type: 'line', yAxisIndex: 2, data: v.putIssuerWeightedStrike ? effectiveData.map(d => +d.putIssuerWeightedStrike.toFixed(2)) : emptyArr, smooth: true, lineStyle: { color: '#7c3aed', width: 2, type: 'dashed' }, itemStyle: { color: '#7c3aed' }, symbol: 'triangle', symbolSize: 5 },
      ],
      animationDuration: 600,
    };

    chart.setOption(option, true);
    chart.resize();
  }, [effectiveData, loading, visibility, isEmpty, snapshotPayload, snapshotProducts]);

  useEffect(() => {
    const handleResize = () => instanceRef.current?.resize();
    window.addEventListener('resize', handleResize);
    return () => { window.removeEventListener('resize', handleResize); instanceRef.current?.dispose(); instanceRef.current = undefined; };
  }, []);

  return (
    <div className="bg-slate-800 rounded-xl shadow-sm border border-slate-700 p-4 relative">
      <SnapshotToolbar
        chartType="warrantlisting"
        underlying={underlying}
        osPctMin={osPctMin}
        osPctMax={osPctMax}
        currentData={data}
        currentProducts={products}
        onSnapshotLoaded={(snapshot) => setSnapshotPayload(snapshot as ChartSnapshotPayload<ListingDateDistributionItem> | null)}
      />
      {isEmpty && (
        <div className="flex items-center justify-center text-slate-500 text-sm" style={{ height: 340 }}>暂无窝轮发行数据</div>
      )}
      <div ref={chartRef} style={{ width: '100%', height: 340, display: isEmpty ? 'none' : 'block' }} />
      {!isEmpty && (
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 mt-3 pt-3 border-t border-slate-700">
          {SERIES_META.map(s => (
            <label key={s.key} className="flex items-center gap-1.5 cursor-pointer select-none">
              <input type="checkbox" checked={visibility[s.key]} onChange={() => toggleSeries(s.key)} className="sr-only" />
              <span className="w-4 h-4 rounded border-2 flex items-center justify-center transition-colors" style={{ borderColor: s.color, backgroundColor: visibility[s.key] ? s.color : 'transparent' }}>
                {visibility[s.key] && (<svg className="w-2.5 h-2.5 text-white" viewBox="0 0 12 12" fill="none"><path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>)}
              </span>
              <span className="flex items-center gap-1">
                {s.icon === 'bar' ? (<span className="inline-block w-3 h-2.5 rounded-sm" style={{ backgroundColor: visibility[s.key] ? s.color : '#475569' }} />) : s.icon === 'dashed' ? (<span className="inline-block w-4 h-0" style={{ borderTop: `2px dashed ${visibility[s.key] ? s.color : '#475569'}` }} />) : (<span className="inline-block w-4 h-0" style={{ borderTop: `2px solid ${visibility[s.key] ? s.color : '#475569'}` }} />)}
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
        category="warrant"
      />
    </div>
  );
};

export default ListingDistributionWarrant;
