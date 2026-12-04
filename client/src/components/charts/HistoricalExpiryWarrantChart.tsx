import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import * as echarts from 'echarts';
import CollapsibleChart from './CollapsibleChart';
import {
  BAR_SERIES_INTERACTION,
  CategoryZoomRange,
  extractCategoryZoom,
  getCategoryDataZoom,
  getCategoryZoomFromChart,
  OVERLAY_LINE_INTERACTION,
  resolveCategoryZoom,
  writeCategoryZoom,
} from './categoryChartUtils';
import { fillWeightedStrikeValues, PANEL_COLORS, formatPrice, formatQty } from './expiryDistribution.shared';
import {
  fetchHistoricalExpiryWarrants,
  HistoricalExpiryWarrantRecord,
} from '../../services/api';
import { readSeriesVisibility, writeSeriesVisibility } from './seriesVisibility';
import ProductDetailModal from '../modals/ProductDetailModal';

interface Props {
  underlying: string | null;
  refreshKey?: number;
  onSync?: () => void | Promise<void>;
  syncing?: boolean;
  syncMessage?: string;
}

const SERIES = [
  { key: 'callWarrantCount', name: '认购证数量', color: '#f97316', kind: 'bar' },
  { key: 'putWarrantCount', name: '认沽证数量', color: '#8b5cf6', kind: 'bar' },
  { key: 'callStreetQtyShares', name: '购轮街货(正股数)', color: '#fb923c', kind: 'line' },
  { key: 'putStreetQtyShares', name: '沽轮街货(正股数)', color: '#a78bfa', kind: 'line' },
  { key: 'callWarrantWeightedStrike', name: '购轮加权行权价', color: '#f59e0b', kind: 'dashed' },
  { key: 'putWarrantWeightedStrike', name: '沽轮加权行权价', color: '#c084fc', kind: 'dashed' },
  { key: 'underlyingPrice', name: '正股价格', color: '#22c55e', kind: 'line' },
] as const;

type SeriesKey = typeof SERIES[number]['key'];

function displayValue(name: string, value: number): string {
  if (name.includes('价格') || name.includes('行权价')) return formatPrice(value);
  if (name.includes('正股数')) return formatQty(value);
  return `${value.toLocaleString('zh-CN')} 个`;
}

/** 只读取历史到期窝轮持久化文件的独立图表。 */
const HistoricalExpiryWarrantChart: React.FC<Props> = ({ underlying, refreshKey = 0, onSync, syncing = false, syncMessage = '' }) => {
  const chartRef = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<echarts.ECharts>();
  const zoomRangeRef = useRef<CategoryZoomRange>();
  const [records, setRecords] = useState<HistoricalExpiryWarrantRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [modalTitle, setModalTitle] = useState('');
  const [modalProducts, setModalProducts] = useState<HistoricalExpiryWarrantRecord['products']>([]);
  const [visibility, setVisibility] = useState<Record<SeriesKey, boolean>>(() => {
    const defaults = SERIES.reduce((result, item) => {
      result[item.key] = true;
      return result;
    }, {} as Record<SeriesKey, boolean>);
    defaults.underlyingPrice = false;
    return readSeriesVisibility('expiry-warrant-history', defaults) as Record<SeriesKey, boolean>;
  });

  useEffect(() => {
    let cancelled = false;
    if (!underlying) {
      setRecords([]);
      setError('');
      setLoading(false);
      return () => { cancelled = true; };
    }
    setLoading(true);
    setError('');
    fetchHistoricalExpiryWarrants(underlying)
      .then(result => { if (!cancelled) setRecords(result.data); })
      .catch(requestError => { if (!cancelled) setError((requestError as Error).message || '历史数据读取失败'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [underlying, refreshKey]);

  const sortedRecords = useMemo(
    () => [...records].sort((a, b) => a.sourceDate.localeCompare(b.sourceDate)),
    [records],
  );
  const dates = sortedRecords.map(record => record.sourceDate);
  const toggleSeries = useCallback((key: SeriesKey) => {
    setVisibility(previous => {
      const next = { ...previous, [key]: !previous[key] };
      writeSeriesVisibility('expiry-warrant-history', next);
      return next;
    });
  }, []);

  useEffect(() => {
    if (!chartRef.current || dates.length === 0) return;
    if (!instanceRef.current) instanceRef.current = echarts.init(chartRef.current);
    const chart = instanceRef.current;
    const zoom = resolveCategoryZoom(
      chart,
      'expiry-warrant-history',
      dates.length,
      getCategoryZoomFromChart(chart, dates.length) || zoomRangeRef.current,
    );
    zoomRangeRef.current = zoom;
    chart.off('datazoom');
    chart.on('datazoom', (params: unknown) => {
      const next = extractCategoryZoom(params, dates.length);
      if (next) {
        zoomRangeRef.current = next;
        writeCategoryZoom('expiry-warrant-history', next);
      }
    });
    chart.off('click');
    chart.on('click', (params: any) => {
      if (params.componentType !== 'series' || params.seriesType !== 'bar') return;
      const seriesName = String(params.seriesName || '');
      const type = seriesName === '认购证数量' ? 'call' : seriesName === '认沽证数量' ? 'put' : null;
      if (!type) return;
      const index = typeof params.dataIndex === 'number' ? params.dataIndex : dates.indexOf(String(params.name || params.axisValue || ''));
      if (index < 0 || index >= sortedRecords.length) return;
      const record = sortedRecords[index];
      const products = record.products.filter(product => product.type === type && product.maturityDate === record.sourceDate);
      setModalTitle(`${seriesName} · ${record.sourceDate}`);
      setModalProducts(products);
      setModalOpen(true);
    });
    if (loading) {
      chart.showLoading('default', { text: '加载中...', maskColor: 'rgba(15,23,42,0.8)' });
      return;
    }
    chart.hideLoading();
    const empty = dates.map(() => null);
    const valueFor = (key: SeriesKey) => sortedRecords.map(record => {
      if (key === 'underlyingPrice') return record.underlyingPrice;
      return record.stats[key as keyof typeof record.stats];
    });
    const rawCallWeightedStrike = valueFor('callWarrantWeightedStrike').map(value => Number(value ?? 0));
    const rawPutWeightedStrike = valueFor('putWarrantWeightedStrike').map(value => Number(value ?? 0));
    const callWeightedStrike = fillWeightedStrikeValues(rawCallWeightedStrike);
    const putWeightedStrike = fillWeightedStrikeValues(rawPutWeightedStrike);
    const option: echarts.EChartsOption = {
      title: {
        text: '历史到期窝轮数据',
        left: 'center',
        textStyle: { fontSize: 14, fontWeight: 600, color: '#e5e7eb' },
      },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'cross' },
        backgroundColor: PANEL_COLORS.tooltipBg,
        borderColor: PANEL_COLORS.tooltipBorder,
        textStyle: { color: '#e5e7eb', fontSize: 12 },
        formatter: (params: any) => {
          const list = Array.isArray(params) ? params : [params];
          let html = `<div style="font-weight:600;margin-bottom:6px;border-bottom:1px solid ${PANEL_COLORS.tooltipBorder};padding-bottom:4px">${list[0]?.axisValue || ''}</div>`;
          for (const item of list) {
            if (item.value == null) continue;
            html += `${item.marker} ${item.seriesName}: ${displayValue(item.seriesName || '', Number(item.value))}<br/>`;
          }
          return html;
        },
      },
      legend: { show: false },
      grid: { left: 65, right: 125, top: 45, bottom: dates.length > 20 ? 58 : 25 },
      dataZoom: getCategoryDataZoom(dates.length, undefined, zoom),
      xAxis: {
        type: 'category',
        data: dates,
        axisLabel: { rotate: dates.length > 15 ? 45 : 0, fontSize: 10, color: PANEL_COLORS.axisLabel },
        axisTick: { alignWithLabel: true },
        axisLine: { lineStyle: { color: PANEL_COLORS.axisLine } },
      },
      yAxis: [
        {
          type: 'value', name: '数量', nameTextStyle: { fontSize: 11, color: PANEL_COLORS.axisLabel },
          axisLabel: { fontSize: 10, color: PANEL_COLORS.axisLabel },
          splitLine: { lineStyle: { type: 'dashed', color: PANEL_COLORS.splitLine } },
          axisLine: { show: true, lineStyle: { color: PANEL_COLORS.axisLine } },
        },
        {
          type: 'value', name: '街货量(正股数)', nameTextStyle: { fontSize: 11, color: PANEL_COLORS.axisLabel },
          axisLabel: { fontSize: 10, color: PANEL_COLORS.axisLabel, formatter: (value: number) => formatQty(value) },
          splitLine: { show: false }, axisLine: { show: false }, show: false,
        },
        {
          type: 'value', name: '行权价 / 正股价', nameTextStyle: { fontSize: 11, color: PANEL_COLORS.axisLabel },
          axisLabel: { fontSize: 10, color: PANEL_COLORS.axisLabel, formatter: (value: number) => formatPrice(value) },
          splitLine: { show: false }, axisLine: { show: true, lineStyle: { color: '#f59e0b' } },
          offset: 55, position: 'right' as const,
        },
      ],
      series: [
        { ...BAR_SERIES_INTERACTION, name: '认购证数量', type: 'bar', yAxisIndex: 0, data: visibility.callWarrantCount ? valueFor('callWarrantCount') : empty, itemStyle: { color: '#f97316' }, barMaxWidth: 20 },
        { ...BAR_SERIES_INTERACTION, name: '认沽证数量', type: 'bar', yAxisIndex: 0, data: visibility.putWarrantCount ? valueFor('putWarrantCount') : empty, itemStyle: { color: '#8b5cf6', borderRadius: [2, 2, 0, 0] }, barMaxWidth: 20 },
        { ...OVERLAY_LINE_INTERACTION, name: '购轮街货(正股数)', type: 'line', yAxisIndex: 1, data: visibility.callStreetQtyShares ? valueFor('callStreetQtyShares').map(value => value == null ? null : Math.round(value)) : empty, smooth: true, lineStyle: { color: '#fb923c', width: 2 }, itemStyle: { color: '#fb923c' }, symbol: 'diamond', symbolSize: 5 },
        { ...OVERLAY_LINE_INTERACTION, name: '沽轮街货(正股数)', type: 'line', yAxisIndex: 1, data: visibility.putStreetQtyShares ? valueFor('putStreetQtyShares').map(value => value == null ? null : Math.round(value)) : empty, smooth: true, lineStyle: { color: '#a78bfa', width: 2 }, itemStyle: { color: '#a78bfa' }, symbol: 'diamond', symbolSize: 5 },
        { ...OVERLAY_LINE_INTERACTION, name: '购轮加权行权价', type: 'line', yAxisIndex: 2, data: visibility.callWarrantWeightedStrike ? callWeightedStrike.map((value, index) => ({ value, rawValue: rawCallWeightedStrike[index] })) : empty, smooth: true, lineStyle: { color: '#f59e0b', width: 2, type: 'dashed' }, itemStyle: { color: '#f59e0b' }, symbol: 'triangle', symbolSize: 5 },
        { ...OVERLAY_LINE_INTERACTION, name: '沽轮加权行权价', type: 'line', yAxisIndex: 2, data: visibility.putWarrantWeightedStrike ? putWeightedStrike.map((value, index) => ({ value, rawValue: rawPutWeightedStrike[index] })) : empty, smooth: true, lineStyle: { color: '#c084fc', width: 2, type: 'dashed' }, itemStyle: { color: '#c084fc' }, symbol: 'triangle', symbolSize: 5 },
        { ...OVERLAY_LINE_INTERACTION, name: '正股价格', type: 'line', yAxisIndex: 2, data: visibility.underlyingPrice ? valueFor('underlyingPrice') : empty, connectNulls: true, smooth: true, lineStyle: { color: '#22c55e', width: 2 }, itemStyle: { color: '#22c55e' }, symbol: 'circle', symbolSize: 5 },
      ],
      animationDuration: 500,
    };
    chart.setOption(option, true);
    chart.resize();
  }, [dates, sortedRecords, visibility, loading]);

  useEffect(() => {
    const resize = () => instanceRef.current?.resize();
    window.addEventListener('resize', resize);
    return () => {
      window.removeEventListener('resize', resize);
      instanceRef.current?.dispose();
      instanceRef.current = undefined;
    };
  }, []);

  const emptyState = !loading && (dates.length === 0 || !!error);
  return (
    <CollapsibleChart
      title="历史到期窝轮数据"
      storageKey="expiry-warrant-history"
      headerActions={<div className="flex items-center gap-2 text-xs text-slate-300">
        <button
          type="button"
          disabled={!underlying || syncing || !onSync}
          title={!underlying ? '请先选择正股' : '整理当前正股的历史到期窝轮信息'}
          onClick={() => { void onSync?.(); }}
          className="px-2.5 py-1 rounded border border-sky-600 bg-sky-900/50 text-sky-200 hover:bg-sky-800/70 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {syncing ? '整理中...' : '到期日信息'}
        </button>
        {syncMessage && <span className="text-slate-400">{syncMessage}</span>}
      </div>}
    >
      <div className="bg-slate-800 rounded-b-xl shadow-sm border border-slate-700 border-t-0 p-4 relative">
        {loading && dates.length === 0 && <div className="flex items-center justify-center text-slate-400 text-sm" style={{ height: 360 }}>读取历史到期数据...</div>}
        {emptyState && <div className="flex flex-col items-center justify-center text-slate-500 text-sm gap-2" style={{ height: 360 }}><span>{error || '暂无历史到期窝轮数据'}</span><span className="text-xs text-slate-600">请点击上方“到期日信息”整理缓存数据</span></div>}
        <div ref={chartRef} style={{ width: '100%', height: 360, display: emptyState || (loading && dates.length === 0) ? 'none' : 'block' }} />
        {!emptyState && dates.length > 0 && <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 mt-3 pt-3 border-t border-slate-700">
          {SERIES.map(series => (
            <label key={series.key} className="flex items-center gap-1.5 cursor-pointer select-none">
              <input type="checkbox" checked={visibility[series.key]} onChange={() => toggleSeries(series.key)} className="sr-only" />
              <span className="w-4 h-4 rounded border-2 flex items-center justify-center" style={{ borderColor: series.color, backgroundColor: visibility[series.key] ? series.color : 'transparent' }}>
                {visibility[series.key] && <svg className="w-2.5 h-2.5 text-white" viewBox="0 0 12 12" fill="none"><path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>}
              </span>
              <span className="text-xs" style={{ color: visibility[series.key] ? PANEL_COLORS.legendActive : PANEL_COLORS.legendInactive }}>{series.name}</span>
            </label>
          ))}
        </div>}
      </div>
      <ProductDetailModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={modalTitle}
        products={modalProducts}
        category="warrant"
      />
    </CollapsibleChart>
  );
};

export default HistoricalExpiryWarrantChart;
