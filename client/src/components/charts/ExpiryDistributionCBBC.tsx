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
} from './expiryDistribution.shared';
import ProductDetailModal from '../modals/ProductDetailModal';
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
  data: ExpiryDistributionItem[];
  products?: DerivativeProduct[];
  loading?: boolean;
}

/** 牛熊证图：8 个系列（牛/熊各 4） */
const SERIES_META: SeriesMeta[] = [
  { key: 'bullCount',          name: '牛证数量',         color: '#ef4444', icon: 'bar' },
  { key: 'bearCount',          name: '熊证数量',         color: '#3b82f6', icon: 'bar' },
  { key: 'bullValue',          name: '牛证街货总值',     color: '#f87171', icon: 'dashDot' },
  { key: 'bearValue',          name: '熊证街货总值',     color: '#60a5fa', icon: 'dashDot' },
  { key: 'bullStreetQty',      name: '牛证街货(正股数)', color: '#06b6d4', icon: 'line' },
  { key: 'bearStreetQty',      name: '熊证街货(正股数)', color: '#a855f7', icon: 'line' },
  { key: 'bullWeightedStrike', name: '牛证加权行权价',   color: '#ec4899', icon: 'dashed' },
  { key: 'bearWeightedStrike', name: '熊证加权行权价',   color: '#6366f1', icon: 'dashed' },
  { key: 'bullIssuerWeightedStrike', name: '牛证券商加权行权价', color: '#be185d', icon: 'dashed' },
  { key: 'bearIssuerWeightedStrike', name: '熊证券商加权行权价', color: '#4338ca', icon: 'dashed' },
];

/**
 * 到期分布曲线 · 牛熊证
 * - 承载 8 个 CBBC 系列（牛/熊各：数量柱 + 街货总值点划线 + 街货(正股数)实线 + 加权行权价虚线）
 * - 独立 4 条 Y 轴，街货量轴标注「街货(正股数)」量纲
 * - 下方 8 项 checkbox 面板就地控制，状态自管
 * - 空数据自判：所有牛/熊系列均为 0 → 展示"暂无牛熊证到期数据"
 * - onChartReady 时 chart.group 赋值为 EXPIRY_DISTRIBUTION_GROUP
 */
const ExpiryDistributionCBBC: React.FC<Props> = ({ data, products = [], loading = false }) => {
  const chartRef = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<echarts.ECharts>();
  const zoomRangeRef = useRef<CategoryZoomRange>();

  const [visibility, setVisibility] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    for (const s of SERIES_META) init[s.key] = true;
    return readSeriesVisibility('expiry-cbbc', init);
  });

  // 弹框状态
  const [modalOpen, setModalOpen] = useState(false);
  const [modalTitle, setModalTitle] = useState('');
  const [modalProducts, setModalProducts] = useState<DerivativeProduct[]>([]);

  const toggleSeries = useCallback((key: string) => {
    setVisibility(prev => {
      const next = { ...prev, [key]: !prev[key] };
      writeSeriesVisibility('expiry-cbbc', next);
      return next;
    });
  }, []);

  const isEmpty =
    data.length === 0 ||
    data.every(d =>
      !d.bullCount && !d.bearCount &&
      !d.bullValue && !d.bearValue &&
      !d.bullStreetQtyShares && !d.bearStreetQtyShares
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
    const zoomRange = resolveCategoryZoom(chart, 'expiry-cbbc', dates.length, currentZoom || zoomRangeRef.current);
    zoomRangeRef.current = zoomRange;
    const handleDataZoom = (params: unknown) => {
      const next = extractCategoryZoom(params, dates.length);
      if (!next) return;
      zoomRangeRef.current = next;
      writeCategoryZoom('expiry-cbbc', next);
    };
    chart.off('datazoom');
    chart.on('datazoom', handleDataZoom);

    // 柱子点击事件
    chart.off('click');
    chart.on('click', (params: any) => {
      if (params.componentType !== 'series') return;
      const sName: string = params.seriesName || '';
      let type: ProductType | null = null;
      let typeLabel = '';
      if (sName === '牛证数量') { type = 'bull'; typeLabel = '牛证'; }
      else if (sName === '熊证数量') { type = 'bear'; typeLabel = '熊证'; }
      if (!type) return;
      const dateIndex = resolveCategoryIndex(params, dates);
      if (dateIndex === undefined) return;
      const dateKey = dates[dateIndex];
      const isMonth = dateKey.length === 7;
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

    const option: echarts.EChartsOption = {
      title: {
        text: '到期分布曲线 · 牛熊证',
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
        // 0: 数量轴
        {
          type: 'value',
          name: '数量',
          nameTextStyle: { fontSize: 11, color: PANEL_COLORS.axisLabel },
          axisLabel: { fontSize: 10, color: PANEL_COLORS.axisLabel },
          splitLine: { lineStyle: { type: 'dashed', color: PANEL_COLORS.splitLine } },
          axisLine: { show: true, lineStyle: { color: PANEL_COLORS.axisLine } },
        },
        // 1: 街货总值轴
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
        // 2: 街货(正股数)轴
        {
          type: 'value',
          name: '街货(正股数)',
          nameTextStyle: { fontSize: 11, color: PANEL_COLORS.axisLabel },
          axisLabel: {
            fontSize: 10,
            color: PANEL_COLORS.axisLabel,
            formatter: (val: number) => formatValue(val),
          },
          splitLine: { show: false },
          axisLine: { show: true, lineStyle: { color: '#06b6d4' } },
          offset: 0,
          show: false,
        },
        // 3: 加权行权价轴
        {
          type: 'value',
          name: '加权行权价',
          nameTextStyle: { fontSize: 11, color: PANEL_COLORS.axisLabel },
          axisLabel: {
            fontSize: 10,
            color: PANEL_COLORS.axisLabel,
            formatter: (val: number) => formatPrice(val),
          },
          splitLine: { show: false },
          axisLine: { show: true, lineStyle: { color: '#ec4899' } },
          offset: 60,
          position: 'right' as const,
        },
      ],
      series: [
        // 牛证数量柱（底部）
        {
          ...BAR_SERIES_INTERACTION,
          name: '牛证数量',
          type: 'bar',
          stack: 'cbbcCount',
          yAxisIndex: 0,
          data: v.bullCount ? data.map(d => d.bullCount) : emptyArr,
          itemStyle: { color: '#ef4444', borderRadius: [0, 0, 0, 0] },
          barMaxWidth: 20,
        },
        // 熊证数量柱（顶部堆叠）
        {
          ...BAR_SERIES_INTERACTION,
          name: '熊证数量',
          type: 'bar',
          stack: 'cbbcCount',
          yAxisIndex: 0,
          data: v.bearCount ? data.map(d => d.bearCount) : emptyArr,
          itemStyle: { color: '#3b82f6', borderRadius: [2, 2, 0, 0] },
          barMaxWidth: 20,
        },
        // 牛证街货总值（点划线）
        {
          ...OVERLAY_LINE_INTERACTION,
          name: '牛证街货总值',
          type: 'line',
          yAxisIndex: 1,
          data: v.bullValue ? data.map(d => d.bullValue) : emptyArr,
          smooth: true,
          lineStyle: { color: '#f87171', width: 2, type: [...DASH_DOT_PATTERN] },
          itemStyle: { color: '#f87171' },
          symbol: 'circle',
          symbolSize: 4,
        },
        // 熊证街货总值（点划线）
        {
          ...OVERLAY_LINE_INTERACTION,
          name: '熊证街货总值',
          type: 'line',
          yAxisIndex: 1,
          data: v.bearValue ? data.map(d => d.bearValue) : emptyArr,
          smooth: true,
          lineStyle: { color: '#60a5fa', width: 2, type: [...DASH_DOT_PATTERN] },
          itemStyle: { color: '#60a5fa' },
          symbol: 'circle',
          symbolSize: 4,
        },
        // 牛证街货(正股数)（实线）
        {
          ...OVERLAY_LINE_INTERACTION,
          name: '牛证街货(正股数)',
          type: 'line',
          yAxisIndex: 2,
          data: v.bullStreetQty ? data.map(d => d.bullStreetQtyShares) : emptyArr,
          smooth: true,
          lineStyle: { color: '#06b6d4', width: 2, type: 'solid' },
          itemStyle: { color: '#06b6d4' },
          symbol: 'rect',
          symbolSize: 5,
        },
        // 熊证街货(正股数)（实线）
        {
          ...OVERLAY_LINE_INTERACTION,
          name: '熊证街货(正股数)',
          type: 'line',
          yAxisIndex: 2,
          data: v.bearStreetQty ? data.map(d => d.bearStreetQtyShares) : emptyArr,
          smooth: true,
          lineStyle: { color: '#a855f7', width: 2, type: 'solid' },
          itemStyle: { color: '#a855f7' },
          symbol: 'rect',
          symbolSize: 5,
        },
        // 牛证加权行权价（虚线）
        {
          ...OVERLAY_LINE_INTERACTION,
          name: '牛证加权行权价',
          type: 'line',
          yAxisIndex: 3,
          data: v.bullWeightedStrike
            ? data.map(d => +d.bullWeightedStrike.toFixed(2))
            : emptyArr,
          smooth: true,
          lineStyle: { color: '#ec4899', width: 2, type: 'dashed' },
          itemStyle: { color: '#ec4899' },
          symbol: 'arrow',
          symbolSize: 5,
        },
        // 熊证加权行权价（虚线）
        {
          ...OVERLAY_LINE_INTERACTION,
          name: '熊证加权行权价',
          type: 'line',
          yAxisIndex: 3,
          data: v.bearWeightedStrike
            ? data.map(d => +d.bearWeightedStrike.toFixed(2))
            : emptyArr,
          smooth: true,
          lineStyle: { color: '#6366f1', width: 2, type: 'dashed' },
          itemStyle: { color: '#6366f1' },
          symbol: 'arrow',
          symbolSize: 5,
        },
        // 牛/熊证券商加权行权价（虚线，按发行量正股数加权）
        {
          ...OVERLAY_LINE_INTERACTION,
          name: '牛证券商加权行权价',
          type: 'line',
          yAxisIndex: 3,
          data: v.bullIssuerWeightedStrike
            ? data.map(d => +d.bullIssuerWeightedStrike.toFixed(2))
            : emptyArr,
          smooth: true,
          lineStyle: { color: '#be185d', width: 2, type: 'dashed' },
          itemStyle: { color: '#be185d' },
          symbol: 'arrow',
          symbolSize: 5,
        },
        {
          ...OVERLAY_LINE_INTERACTION,
          name: '熊证券商加权行权价',
          type: 'line',
          yAxisIndex: 3,
          data: v.bearIssuerWeightedStrike
            ? data.map(d => +d.bearIssuerWeightedStrike.toFixed(2))
            : emptyArr,
          smooth: true,
          lineStyle: { color: '#4338ca', width: 2, type: 'dashed' },
          itemStyle: { color: '#4338ca' },
          symbol: 'arrow',
          symbolSize: 5,
        },
      ],
      animationDuration: 600,
      animationEasing: 'cubicOut',
    };

    chart.setOption(option, true);
    // 当 chart div 从 display:none 切回 block 时，需要 resize 以适配容器尺寸
    chart.resize();
  }, [data, loading, visibility, isEmpty]);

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
        <div className="flex items-center justify-center text-slate-500 text-sm" style={{ height: 340 }}>
          暂无牛熊证到期数据
        </div>
      )}
      <div ref={chartRef} style={{ width: '100%', height: 340, display: isEmpty ? 'none' : 'block' }} />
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
        category="cbbc"
      />
    </div>
  );
};

export default ExpiryDistributionCBBC;
