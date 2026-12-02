import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import * as echarts from 'echarts';
import { DerivativeProduct, ExpiryComparisonItem, ProductType } from '@shared/types';
import { calcExpiryComparison } from '@shared/analytics';
import ProductDetailModal, { ProductDetailGroup } from '../modals/ProductDetailModal';
import SnapshotToolbar from './SnapshotToolbar';
import { ChartSnapshotPayload } from '@shared/snapshot';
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
  title: string;
  warrantType: 'put' | 'call';
  cbbcType: 'bull' | 'bear';
  products?: DerivativeProduct[];
  underlyingPrice?: number;
  loading?: boolean;
  underlying?: string | null;
  storageKey: string;
}

const typeLabel: Record<'put' | 'call' | 'bull' | 'bear', string> = {
  put: '认沽证', call: '认购证', bull: '牛证', bear: '熊证',
};

function parseDraft(value: string): number | undefined | null {
  if (!value.trim()) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

function formatDefault(value: number | undefined): string {
  return value === undefined ? '' : value.toFixed(2);
}

function inRange(value: number | undefined, min?: number, max?: number): boolean {
  return value !== undefined && Number.isFinite(value)
    && (min === undefined || value >= min)
    && (max === undefined || value <= max);
}

/** 到期日维度的窝轮/牛熊证价格区间对照图。 */
const ExpiryComparisonChart: React.FC<Props> = ({
  title, warrantType, cbbcType, products = [], underlyingPrice, loading = false, underlying = null, storageKey,
}) => {
  const chartRef = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<echarts.ECharts>();
  const zoomRangeRef = useRef<CategoryZoomRange>();
  const lastUnderlyingRef = useRef<string | null | undefined>(underlying);
  const [manual, setManual] = useState(false);
  const [draftMin, setDraftMin] = useState('');
  const [draftMax, setDraftMax] = useState('');
  const [effectiveRange, setEffectiveRange] = useState<{ min?: number; max?: number }>({});
  const [rangeError, setRangeError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [modalTitle, setModalTitle] = useState('');
  const [modalGroups, setModalGroups] = useState<ProductDetailGroup[]>([]);
  const [snapshotPayload, setSnapshotPayload] = useState<ChartSnapshotPayload | null>(null);

  const snapshotUnavailable = !!snapshotPayload
    && snapshotPayload.detailsStatus !== 'embedded'
    && snapshotPayload.detailsStatus !== 'verified';
  const effectiveProducts = snapshotPayload
    ? (snapshotUnavailable ? [] : (snapshotPayload.products ?? []))
    : products;

  const latestPrice = underlyingPrice;
  const defaultMin = latestPrice === undefined ? undefined : Math.max(0, latestPrice - 10);
  const defaultMax = latestPrice === undefined ? undefined : latestPrice + 10;

  useEffect(() => {
    if (lastUnderlyingRef.current !== underlying) {
      lastUnderlyingRef.current = underlying;
      setManual(false);
      setRangeError('');
    }
    if (!manual && latestPrice !== undefined) {
      setDraftMin(formatDefault(defaultMin));
      setDraftMax(formatDefault(defaultMax));
      setEffectiveRange({ min: defaultMin, max: defaultMax });
    }
  }, [underlying, latestPrice, defaultMin, defaultMax, manual]);

  const applyDraft = useCallback((nextMinText: string, nextMaxText: string) => {
    const min = parseDraft(nextMinText);
    const max = parseDraft(nextMaxText);
    if (min === null || max === null) {
      setRangeError('请输入非负数字');
      return;
    }
    if (min !== undefined && max !== undefined && min > max) {
      setRangeError('下限不能大于上限');
      return;
    }
    setRangeError('');
    setManual(true);
    setEffectiveRange({ min, max });
  }, []);

  const comparisonData = useMemo<ExpiryComparisonItem[]>(() => calcExpiryComparison(
    effectiveProducts, warrantType, cbbcType, effectiveRange.min, effectiveRange.max,
  ), [effectiveProducts, warrantType, cbbcType, effectiveRange]);
  const dates = comparisonData.map(item => item.date);
  const isEmpty = comparisonData.length === 0;
  const barColor = warrantType === 'put' ? '#8b5cf6' : '#f97316';
  const lineColor = warrantType === 'put' ? '#a78bfa' : '#fb923c';
  const cbbcColor = cbbcType === 'bull' ? '#06b6d4' : '#a855f7';
  const warrantName = `${typeLabel[warrantType]}数量`;
  const warrantQtyName = `${warrantType === 'put' ? '沽轮' : '购轮'}街货(正股数)`;
  const cbbcQtyName = `${typeLabel[cbbcType]}街货(正股数)`;

  useEffect(() => {
    if (!chartRef.current || isEmpty) return;
    if (!instanceRef.current) instanceRef.current = echarts.init(chartRef.current);
    const chart = instanceRef.current;
    const currentZoom = getCategoryZoomFromChart(chart, dates.length);
    const zoomRange = resolveCategoryZoom(chart, storageKey, dates.length, currentZoom || zoomRangeRef.current);
    zoomRangeRef.current = zoomRange;
    chart.off('datazoom');
    chart.on('datazoom', (params: unknown) => {
      const next = extractCategoryZoom(params, dates.length);
      if (next) {
        zoomRangeRef.current = next;
        writeCategoryZoom(storageKey, next);
      }
    });
    chart.off('click');
    chart.on('click', (params: any) => {
      if (params.componentType !== 'series' || params.seriesType !== 'bar') return;
      const index = resolveCategoryIndex(params, dates);
      if (index === undefined) return;
      const date = dates[index];
      if (snapshotUnavailable) {
        setModalTitle('历史缓存缺失，无法显示产品明细');
        setModalGroups([]);
        setModalOpen(true);
        return;
      }
      const warrantProducts = effectiveProducts.filter(p => p.category === 'warrant' && p.type === warrantType && p.maturityDate === date && inRange(p.strikePrice, effectiveRange.min, effectiveRange.max));
      const cbbcProducts = effectiveProducts.filter(p => p.category === 'cbbc' && p.type === cbbcType && inRange(p.callPrice, effectiveRange.min, effectiveRange.max));
      setModalTitle(`${title} · ${date}`);
      setModalGroups([
        { title: `${typeLabel[warrantType]}（到期日 ${date}）`, products: warrantProducts, category: 'warrant' },
        { title: `${typeLabel[cbbcType]}（回收价区间）`, products: cbbcProducts, category: 'cbbc' },
      ]);
      setModalOpen(true);
    });
    if (loading) {
      chart.showLoading('default', { text: '加载中...', maskColor: 'rgba(15,23,42,0.8)' });
      return;
    }
    chart.hideLoading();
    const empty = dates.map(() => null);
    const option: echarts.EChartsOption = {
      title: { text: title, left: 'center', textStyle: { fontSize: 14, fontWeight: 600, color: '#e5e7eb' } },
      tooltip: {
        trigger: 'axis', axisPointer: { type: 'cross' }, backgroundColor: 'rgba(30,41,59,0.95)', borderColor: '#475569', textStyle: { color: '#e5e7eb', fontSize: 12 },
        formatter: (params: any) => {
          const list = Array.isArray(params) ? params : [params];
          let html = `<div style="font-weight:600;margin-bottom:6px">${list[0]?.axisValue || ''}</div>`;
          for (const item of list) {
            if (item.value == null) continue;
            const value = item.seriesName.includes('正股数') ? Math.round(item.value).toLocaleString('zh-CN') : `${item.value} 个`;
            html += `${item.marker} ${item.seriesName}: ${value}<br/>`;
          }
          return html;
        },
      },
      legend: { show: false },
      grid: { left: 60, right: 105, top: 45, bottom: dates.length > 20 ? 58 : 25 },
      dataZoom: getCategoryDataZoom(dates.length, undefined, zoomRange),
      xAxis: { type: 'category', data: dates, axisLabel: { rotate: dates.length > 15 ? 45 : 0, fontSize: 10, color: '#94a3b8' }, axisLine: { lineStyle: { color: '#475569' } } },
      yAxis: [
        { type: 'value', name: '数量', nameTextStyle: { fontSize: 11, color: '#94a3b8' }, axisLabel: { fontSize: 10, color: '#94a3b8' }, splitLine: { lineStyle: { type: 'dashed', color: '#334155' } }, axisLine: { lineStyle: { color: '#475569' } } },
        { type: 'value', name: '街货正股数', nameTextStyle: { fontSize: 11, color: '#94a3b8' }, axisLabel: { fontSize: 10, color: '#94a3b8', formatter: (value: number) => value.toLocaleString('zh-CN') }, splitLine: { show: false }, axisLine: { lineStyle: { color: cbbcColor } } },
      ],
      series: [
        { ...BAR_SERIES_INTERACTION, name: warrantName, type: 'bar', yAxisIndex: 0, data: comparisonData.map(item => item.warrantCount), itemStyle: { color: barColor, borderRadius: [2, 2, 0, 0] }, barMaxWidth: 22 },
        { ...OVERLAY_LINE_INTERACTION, name: warrantQtyName, type: 'line', yAxisIndex: 1, data: comparisonData.map(item => Math.round(item.warrantStreetQtyShares)), smooth: true, lineStyle: { color: lineColor, width: 2 }, itemStyle: { color: lineColor }, symbol: 'diamond', symbolSize: 5 },
        { ...OVERLAY_LINE_INTERACTION, name: cbbcQtyName, type: 'line', yAxisIndex: 1, data: comparisonData.map(item => Math.round(item.cbbcStreetQtyShares)), lineStyle: { color: cbbcColor, width: 2, type: 'dashed' }, itemStyle: { color: cbbcColor }, symbol: 'none' },
      ],
      animationDuration: 400,
    };
    chart.setOption(option, true);
    chart.resize();
  }, [comparisonData, dates, effectiveRange, loading, isEmpty, effectiveProducts, snapshotUnavailable, warrantType, cbbcType, title, storageKey, warrantName, warrantQtyName, cbbcQtyName, barColor, lineColor, cbbcColor]);

  useEffect(() => () => { instanceRef.current?.dispose(); instanceRef.current = undefined; }, []);

  const inputClass = 'w-24 bg-slate-700 border border-slate-600 rounded px-2 py-1 text-xs text-slate-200';
  return (
    <div className="bg-slate-800 rounded-xl shadow-sm border border-slate-700 p-4 relative">
      <SnapshotToolbar
        chartType="callprice"
        underlying={underlying}
        osPctMin={0}
        osPctMax={100}
        currentData={[]}
        currentProducts={products}
        allowSave={false}
        onSnapshotLoaded={setSnapshotPayload}
      />
      <div className="flex flex-wrap items-center gap-2 mb-2 text-xs text-slate-300">
        <span>行权价/回收价区间</span>
        <input aria-label={`${title}下限`} className={inputClass} type="number" min="0" step="0.01" value={draftMin} onChange={e => { setDraftMin(e.target.value); applyDraft(e.target.value, draftMax); }} onKeyDown={e => { if (e.key === 'Enter') applyDraft(draftMin, draftMax); }} placeholder="下限" />
        <span>至</span>
        <input aria-label={`${title}上限`} className={inputClass} type="number" min="0" step="0.01" value={draftMax} onChange={e => { setDraftMax(e.target.value); applyDraft(draftMin, e.target.value); }} onKeyDown={e => { if (e.key === 'Enter') applyDraft(draftMin, draftMax); }} placeholder="上限" />
        {latestPrice !== undefined && !manual && <span className="text-slate-500">默认 {latestPrice.toFixed(2)} ± 10</span>}
        {rangeError && <span className="text-red-300">{rangeError}</span>}
      </div>
      {isEmpty && <div className="flex items-center justify-center text-slate-500 text-sm" style={{ height: 320 }}>暂无符合区间的到期数据</div>}
      {snapshotUnavailable && <div className="flex items-center justify-center text-amber-300 text-sm" style={{ height: 320 }}>历史缓存缺失，无法显示产品明细</div>}
      <div ref={chartRef} style={{ width: '100%', height: 320, display: isEmpty ? 'none' : 'block' }} />
      <ProductDetailModal open={modalOpen} onClose={() => setModalOpen(false)} title={modalTitle} products={[]} category="warrant" groups={modalGroups} />
    </div>
  );
};

export default ExpiryComparisonChart;
