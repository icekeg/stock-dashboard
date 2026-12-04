import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as echarts from 'echarts';
import { ExpiryDistributionItem, DerivativeProduct, ProductType } from '@shared/types';
import {
  SeriesMeta,
  EXPIRY_DISTRIBUTION_GROUP,
  DASH_DOT_PATTERN,
  PANEL_COLORS,
  formatValue,
  formatPrice,
  buildTooltipFormatter,
  fillWeightedStrikeValues,
} from './expiryDistribution.shared';
import { readSeriesVisibility, writeSeriesVisibility } from './seriesVisibility';
import ProductDetailModal from '../modals/ProductDetailModal';
import type { UnderlyingPricePoint } from '../../services/api';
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
  data: ExpiryDistributionItem[];
  products?: DerivativeProduct[];
  loading?: boolean;
  underlyingPrices?: UnderlyingPricePoint[];
}

/** 窝轮图：8 个系列 */
const SERIES_META: SeriesMeta[] = [
  { key: 'callWarrantCount',          name: '认购证数量',         color: '#f97316', icon: 'bar' },
  { key: 'putWarrantCount',           name: '认沽证数量',         color: '#8b5cf6', icon: 'bar' },
  { key: 'callWarrantValue',          name: '购轮街货总值',       color: '#fb923c', icon: 'dashDot' },
  { key: 'putWarrantValue',           name: '沽轮街货总值',       color: '#a78bfa', icon: 'dashDot' },
  { key: 'callStreetQty',             name: '购轮街货(正股数)',   color: '#fb923c', icon: 'line' },
  { key: 'putStreetQty',              name: '沽轮街货(正股数)',   color: '#a78bfa', icon: 'line' },
  { key: 'callWarrantWeightedStrike', name: '购轮加权行权价',     color: '#f59e0b', icon: 'dashed' },
  { key: 'putWarrantWeightedStrike',  name: '沽轮加权行权价',     color: '#c084fc', icon: 'dashed' },
  { key: 'callIssuerWeightedStrike',  name: '购轮券商加权行权价', color: '#ea580c', icon: 'dashed' },
  { key: 'putIssuerWeightedStrike',   name: '沽轮券商加权行权价', color: '#7c3aed', icon: 'dashed' },
  { key: 'underlyingPrice',            name: '正股价格',           color: '#22c55e', icon: 'line' },
];

/**
 * 到期分布曲线 · 窝轮
 * - 承载 8 个窝轮系列（认购/认沽堆叠柱 + 购/沽轮街货总值点划线 + 购/沽街货实线 + 购/沽加权行权价虚线）
 * - 独立 4 条 Y 轴，与 CBBC 图完全解耦
 * - 下方 8 项 checkbox 面板就地控制，状态自管
 * - 空数据自判：所有窝轮系列均为 0 → 展示"暂无窝轮到期数据"，不渲染空 ECharts 实例
 * - onChartReady 时把 chart.group 赋值为 EXPIRY_DISTRIBUTION_GROUP，供容器通过 echarts.connect 联动
 */
const ExpiryDistributionWarrant: React.FC<Props> = ({ data, products = [], loading = false, underlyingPrices = [] }) => {
  const chartRef = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<echarts.ECharts>();
  const zoomRangeRef = useRef<CategoryZoomRange>();

  const [visibility, setVisibility] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    for (const s of SERIES_META) init[s.key] = true;
    init.underlyingPrice = false;
    return readSeriesVisibility('expiry-warrant', init);
  });

  // 弹框状态
  const [modalOpen, setModalOpen] = useState(false);
  const [modalTitle, setModalTitle] = useState('');
  const [modalProducts, setModalProducts] = useState<DerivativeProduct[]>([]);

  const toggleSeries = useCallback((key: string) => {
    setVisibility(prev => {
      const next = { ...prev, [key]: !prev[key] };
      writeSeriesVisibility('expiry-warrant', next);
      return next;
    });
  }, []);

  // 空数据判定：所有窝轮相关字段累加为 0
  const isEmpty =
    data.length === 0 ||
    data.every(
      d =>
        !d.callWarrantCount &&
        !d.putWarrantCount &&
        !d.callWarrantValue &&
        !d.putWarrantValue &&
        !d.callStreetQtyShares &&
        !d.putStreetQtyShares,
    );

  useEffect(() => {
    if (!chartRef.current || isEmpty) return;

    if (!instanceRef.current) {
      instanceRef.current = echarts.init(chartRef.current);
      instanceRef.current.group = EXPIRY_DISTRIBUTION_GROUP;
    }
    const chart = instanceRef.current;
    const dates = data.map(d => d.date);
    const currentZoom = getCategoryZoomFromChart(chart, dates.length);
    const zoomRange = resolveCategoryZoom(chart, 'expiry-warrant', dates.length, currentZoom || zoomRangeRef.current);
    zoomRangeRef.current = zoomRange;
    const handleDataZoom = (params: unknown) => {
      const next = extractCategoryZoom(params, dates.length);
      if (!next) return;
      zoomRangeRef.current = next;
      writeCategoryZoom('expiry-warrant', next);
    };
    chart.off('datazoom');
    chart.on('datazoom', handleDataZoom);

    // 柱子点击事件（每次 setOption 前先 off 再 on，避免重复绑定）
    chart.off('click');
    chart.on('click', (params: any) => {
      if (params.componentType !== 'series') return;
      const sName: string = params.seriesName || '';
      let type: ProductType | null = null;
      let typeLabel = '';
      if (sName === '认购证数量') { type = 'call'; typeLabel = '认购证'; }
      else if (sName === '认沽证数量') { type = 'put'; typeLabel = '认沽证'; }
      if (!type) return; // 仅数量柱子响应
      const dateIndex = resolveCategoryIndex(params, dates);
      if (dateIndex === undefined) return;
      const dateKey = dates[dateIndex];
      const isMonth = dateKey.length === 7; // YYYY-MM
      const filtered = products.filter(p => {
        if (p.type !== type) return false;
        return isMonth ? p.maturityDate.startsWith(dateKey) : p.maturityDate === dateKey;
      });
      setModalTitle(`${typeLabel} · ${dateKey}`);
      setModalProducts(filtered);
      setModalOpen(true);
    });

    if (loading) {
      chart.showLoading('default', { text: '加载中...', maskColor: 'rgba(15,23,42,0.8)' });
      return;
    }
    chart.hideLoading();

    const v = visibility;
    const emptyArr = dates.map(() => null);
    const rawCallWeightedStrike = data.map(d => +d.callWarrantWeightedStrike.toFixed(2));
    const rawPutWeightedStrike = data.map(d => +d.putWarrantWeightedStrike.toFixed(2));
    const callWeightedStrike = fillWeightedStrikeValues(rawCallWeightedStrike);
    const putWeightedStrike = fillWeightedStrikeValues(rawPutWeightedStrike);
    const priceByExpiry = new Map(underlyingPrices.map(point => [point.expiryDate, point]));
    const underlyingPriceData = dates.map(date => {
      const point = priceByExpiry.get(date);
      return point ? { value: point.price, rawValue: point.price, sourceDate: point.priceDate } : null;
    });

    const option: echarts.EChartsOption = {
      title: {
        text: '到期分布曲线 · 窝轮',
        left: 'center',
        textStyle: { fontSize: 14, fontWeight: 600, color: '#e5e7eb' },
      },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'cross' },
        backgroundColor: PANEL_COLORS.tooltipBg,
        borderColor: PANEL_COLORS.tooltipBorder,
        textStyle: { color: '#e5e7eb', fontSize: 12 },
        formatter: buildTooltipFormatter(),
      },
      legend: { show: false },
      grid: { left: 65, right: 130, top: 45, bottom: dates.length > 20 ? 58 : 20 },
      dataZoom: getCategoryDataZoom(dates.length, undefined, zoomRange),
      xAxis: {
        type: 'category',
        data: dates,
        axisLabel: {
          rotate: dates.length > 15 ? 45 : 0,
          fontSize: 10,
          color: PANEL_COLORS.axisLabel,
        },
        axisTick: { alignWithLabel: true },
        axisLine: { lineStyle: { color: PANEL_COLORS.axisLine } },
      },
      yAxis: [
        {
          type: 'value',
          name: '数量',
          nameTextStyle: { fontSize: 11, color: PANEL_COLORS.axisLabel },
          axisLabel: { fontSize: 10, color: PANEL_COLORS.axisLabel },
          splitLine: { lineStyle: { type: 'dashed', color: PANEL_COLORS.splitLine } },
          axisLine: { show: true, lineStyle: { color: PANEL_COLORS.axisLine } },
        },
        {
          type: 'value',
          name: '街货总值',
          nameTextStyle: { fontSize: 11, color: PANEL_COLORS.axisLabel },
          axisLabel: {
            fontSize: 10,
            color: PANEL_COLORS.axisLabel,
            formatter: (val: number) => formatValue(val),
          },
          splitLine: { show: false },
          axisLine: { show: false },
        },
        {
          type: 'value',
          name: '街货量(正股数)',
          nameTextStyle: { fontSize: 11, color: PANEL_COLORS.axisLabel },
          axisLabel: {
            fontSize: 10,
            color: PANEL_COLORS.axisLabel,
            formatter: (val: number) => formatValue(val),
          },
          splitLine: { show: false },
          axisLine: { show: true, lineStyle: { color: '#14b8a6' } },
          offset: 0,
          show: false,
        },
        {
          type: 'value',
          name: '行权价 / 正股价',
          nameTextStyle: { fontSize: 11, color: PANEL_COLORS.axisLabel },
          axisLabel: {
            fontSize: 10,
            color: PANEL_COLORS.axisLabel,
            formatter: (val: number) => formatPrice(val),
          },
          splitLine: { show: false },
          axisLine: { show: true, lineStyle: { color: '#f59e0b' } },
          offset: 60,
          position: 'right' as const,
        },
      ],
      series: [
        // 数量柱：认购 + 认沽（堆叠）
        {
          ...BAR_SERIES_INTERACTION,
          name: '认购证数量',
          type: 'bar',
          stack: 'count',
          yAxisIndex: 0,
          data: v.callWarrantCount ? data.map(d => d.callWarrantCount) : emptyArr,
          itemStyle: { color: '#f97316' },
          barMaxWidth: 20,
        },
        {
          ...BAR_SERIES_INTERACTION,
          name: '认沽证数量',
          type: 'bar',
          stack: 'count',
          yAxisIndex: 0,
          data: v.putWarrantCount ? data.map(d => d.putWarrantCount) : emptyArr,
          itemStyle: { color: '#8b5cf6', borderRadius: [2, 2, 0, 0] },
          barMaxWidth: 20,
        },
        // 购/沽轮街货总值（点划线）
        {
          ...OVERLAY_LINE_INTERACTION,
          name: '购轮街货总值',
          type: 'line',
          yAxisIndex: 1,
          data: v.callWarrantValue ? data.map(d => d.callWarrantValue) : emptyArr,
          smooth: true,
          lineStyle: { color: '#fb923c', width: 2, type: [...DASH_DOT_PATTERN] },
          itemStyle: { color: '#fb923c' },
          symbol: 'circle',
          symbolSize: 4,
        },
        {
          ...OVERLAY_LINE_INTERACTION,
          name: '沽轮街货总值',
          type: 'line',
          yAxisIndex: 1,
          data: v.putWarrantValue ? data.map(d => d.putWarrantValue) : emptyArr,
          smooth: true,
          lineStyle: { color: '#a78bfa', width: 2, type: [...DASH_DOT_PATTERN] },
          itemStyle: { color: '#a78bfa' },
          symbol: 'circle',
          symbolSize: 4,
        },
        // 购/沽轮街货(正股数) 实线
        {
          ...OVERLAY_LINE_INTERACTION,
          name: '购轮街货(正股数)',
          type: 'line',
          yAxisIndex: 2,
          data: v.callStreetQty ? data.map(d => Math.round(d.callStreetQtyShares)) : emptyArr,
          smooth: true,
          lineStyle: { color: '#fb923c', width: 2, type: 'solid' },
          itemStyle: { color: '#fb923c' },
          symbol: 'diamond',
          symbolSize: 5,
        },
        {
          ...OVERLAY_LINE_INTERACTION,
          name: '沽轮街货(正股数)',
          type: 'line',
          yAxisIndex: 2,
          data: v.putStreetQty ? data.map(d => Math.round(d.putStreetQtyShares)) : emptyArr,
          smooth: true,
          lineStyle: { color: '#a78bfa', width: 2, type: 'solid' },
          itemStyle: { color: '#a78bfa' },
          symbol: 'diamond',
          symbolSize: 5,
        },
        // 购/沽轮加权行权价（虚线）
        {
          ...OVERLAY_LINE_INTERACTION,
          name: '购轮加权行权价',
          type: 'line',
          yAxisIndex: 3,
          data: v.callWarrantWeightedStrike
            ? callWeightedStrike.map((value, index) => ({ value, rawValue: rawCallWeightedStrike[index] }))
            : emptyArr,
          smooth: true,
          lineStyle: { color: '#f59e0b', width: 2, type: 'dashed' },
          itemStyle: { color: '#f59e0b' },
          symbol: 'triangle',
          symbolSize: 5,
        },
        {
          ...OVERLAY_LINE_INTERACTION,
          name: '沽轮加权行权价',
          type: 'line',
          yAxisIndex: 3,
          data: v.putWarrantWeightedStrike
            ? putWeightedStrike.map((value, index) => ({ value, rawValue: rawPutWeightedStrike[index] }))
            : emptyArr,
          smooth: true,
          lineStyle: { color: '#c084fc', width: 2, type: 'dashed' },
          itemStyle: { color: '#c084fc' },
          symbol: 'triangle',
          symbolSize: 5,
        },
        {
          ...OVERLAY_LINE_INTERACTION,
          name: '正股价格',
          type: 'line',
          yAxisIndex: 3,
          data: v.underlyingPrice ? underlyingPriceData : emptyArr,
          connectNulls: true,
          smooth: true,
          lineStyle: { color: '#22c55e', width: 2, type: 'solid' },
          itemStyle: { color: '#22c55e' },
          symbol: 'circle',
          symbolSize: 5,
        },
        // 购/沽轮券商加权行权价（虚线，按发行量正股数加权）
        {
          ...OVERLAY_LINE_INTERACTION,
          name: '购轮券商加权行权价',
          type: 'line',
          yAxisIndex: 3,
          data: v.callIssuerWeightedStrike
            ? data.map(d => +d.callIssuerWeightedStrike.toFixed(2))
            : emptyArr,
          smooth: true,
          lineStyle: { color: '#ea580c', width: 2, type: 'dashed' },
          itemStyle: { color: '#ea580c' },
          symbol: 'triangle',
          symbolSize: 5,
        },
        {
          ...OVERLAY_LINE_INTERACTION,
          name: '沽轮券商加权行权价',
          type: 'line',
          yAxisIndex: 3,
          data: v.putIssuerWeightedStrike
            ? data.map(d => +d.putIssuerWeightedStrike.toFixed(2))
            : emptyArr,
          smooth: true,
          lineStyle: { color: '#7c3aed', width: 2, type: 'dashed' },
          itemStyle: { color: '#7c3aed' },
          symbol: 'triangle',
          symbolSize: 5,
        },
      ],
      animationDuration: 600,
      animationEasing: 'cubicOut',
    };

    chart.setOption(option, true);
    // 当 chart div 从 display:none 切回 block 时，需要 resize 以适配容器尺寸
    chart.resize();
  }, [data, loading, visibility, isEmpty, underlyingPrices]);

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
      {isEmpty && (
        <div className="flex items-center justify-center text-slate-500 text-sm" style={{ height: 360 }}>
          暂无窝轮到期数据
        </div>
      )}
      <div ref={chartRef} style={{ width: '100%', height: 360, display: isEmpty ? 'none' : 'block' }} />
      {/* 自定义系列 checkbox 控制面板（仅窝轮 8 项） */}
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 mt-3 pt-3 border-t border-slate-700">
        {SERIES_META.map(s => (
          <label key={s.key} className="flex items-center gap-1.5 cursor-pointer select-none group">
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
                <span
                  className="inline-block w-3 h-2.5 rounded-sm"
                  style={{ backgroundColor: visibility[s.key] ? s.color : PANEL_COLORS.legendOffColor }}
                />
              ) : s.icon === 'dashDot' ? (
                <span
                  className="inline-block w-4 h-0"
                  style={{
                    borderTop: `2px ${visibility[s.key] ? s.color : PANEL_COLORS.legendOffColor} dashed`,
                    backgroundImage: `radial-gradient(circle, ${visibility[s.key] ? s.color : PANEL_COLORS.legendOffColor} 1px, transparent 1px)`,
                    backgroundSize: '6px 2px',
                    backgroundPosition: 'center',
                  }}
                />
              ) : (
                <span
                  className="inline-block w-4 h-0 border-t-2"
                  style={{
                    borderColor: visibility[s.key] ? s.color : PANEL_COLORS.legendOffColor,
                    borderStyle: s.icon === 'dashed' ? 'dashed' : 'solid',
                  }}
                />
              )}
              <span
                className="text-xs transition-colors"
                style={{ color: visibility[s.key] ? PANEL_COLORS.legendActive : PANEL_COLORS.legendInactive }}
              >
                {s.name}
              </span>
            </span>
          </label>
        ))}
      </div>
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

export default ExpiryDistributionWarrant;
