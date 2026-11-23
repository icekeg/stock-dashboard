import React, { useEffect, useRef } from 'react';
import * as echarts from 'echarts';
import { Ahr999Point, BitcoinPriceMarker, BtcOhlcPoint } from '@shared/bitcoin';
import { getPaddedExtent, getVisibleRange, resolveAhr999ChartDate } from './ahr999ChartUtils';

interface Ahr999ChartProps {
  data: Ahr999Point[];
  loading?: boolean;
  markers?: BitcoinPriceMarker[];
  ohlcByDate?: Record<string, BtcOhlcPoint>;
  onDateSelect?: (date: string) => void;
  focusRequest?: { date: string; token: number } | null;
}

const AHR999_FALLBACK_EXTENT: [number, number] = [0, 1.5];
const PRICE_FALLBACK_EXTENT: [number, number] = [0, 1];

const Ahr999Chart: React.FC<Ahr999ChartProps> = ({ data, loading = false, markers = [], ohlcByDate = {}, onDateSelect, focusRequest }) => {
  const chartRef = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<echarts.ECharts>();

  useEffect(() => {
    if (!chartRef.current) return;
    if (!instanceRef.current) instanceRef.current = echarts.init(chartRef.current);
    const chart = instanceRef.current;

    if (loading) {
      chart.showLoading('default', {
        text: '加载 AHR999 数据中...',
        color: '#38bdf8',
        textColor: '#cbd5e1',
        maskColor: 'rgba(15, 23, 42, 0.75)',
      });
      return;
    }

    chart.hideLoading();
    const points = [...data].sort((left, right) => left.date.localeCompare(right.date));
    const pointByDate = new Map(points.map((point) => [point.date, point]));
    const indexByDate = new Map(points.map((point, index) => [point.date, index]));
    const currentOption = chart.getOption?.() || {};
    const previousZoom = ((currentOption as any).dataZoom as any[] | undefined)?.[0] || {};
    const preservedStart = typeof previousZoom.start === 'number' ? previousZoom.start : 70;
    const preservedEnd = typeof previousZoom.end === 'number' ? previousZoom.end : 100;

    const updateYAxisExtent = (startIndex: number, endIndex: number) => {
      const visiblePoints = points.slice(startIndex, endIndex + 1);
      const visibleMarkers = markers.filter((marker) => {
        const index = indexByDate.get(marker.date);
        return index !== undefined && index >= startIndex && index <= endIndex;
      });
      const [ahr999Min, ahr999Max] = getPaddedExtent(
        [
          ...visiblePoints.map((point) => point.ahr999).filter((value): value is number => value !== null),
          ...visibleMarkers.map((marker) => marker.ahr999).filter((value): value is number => value !== null),
        ],
        AHR999_FALLBACK_EXTENT,
      );
      const [priceMin, priceMax] = getPaddedExtent(
        visiblePoints.map((point) => point.close),
        PRICE_FALLBACK_EXTENT,
      );
      chart.setOption({
        yAxis: [
          { min: ahr999Min, max: ahr999Max },
          { min: priceMin, max: priceMax },
        ],
      }, { silent: true });
    };

    const handleDataZoom = (params: any) => {
      const zoom = params?.batch?.[0] ?? params ?? {};
      const asFiniteNumber = (value: unknown): number | undefined => (
        typeof value === 'number' && Number.isFinite(value) ? value : undefined
      );
      const range = getVisibleRange(
        points.length,
        asFiniteNumber(zoom.start),
        asFiniteNumber(zoom.end),
        asFiniteNumber(zoom.startValue),
        asFiniteNumber(zoom.endValue),
      );
      updateYAxisExtent(range.startIndex, range.endIndex);
    };

    chart.off('datazoom');
    chart.on('datazoom', handleDataZoom);

    chart.setOption({
      backgroundColor: 'transparent',
      title: {
        text: '比特币 AHR999 与价格走势',
        left: 'center',
        textStyle: { color: '#e2e8f0', fontSize: 16, fontWeight: 600 },
      },
      legend: {
        top: 30,
        textStyle: { color: '#cbd5e1' },
        data: ['AHR999', 'BTC 收盘价', '最高价对应 AHR999', '最低价对应 AHR999', '自定义价格对应 AHR999'],
      },
      grid: { left: 62, right: 74, top: 78, bottom: 92 },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'cross' },
        backgroundColor: 'rgba(30, 41, 59, 0.96)',
        borderColor: '#475569',
        textStyle: { color: '#e2e8f0' },
        formatter: (params: any[]) => {
          const date = params?.[0]?.axisValue ?? params?.[0]?.name;
          const point = pointByDate.get(date);
          if (!point) return '';
          const dateMarkers = markers.filter((marker) => marker.date === date);
          const ohlc = ohlcByDate[date];
          return [
            point.date,
            `BTC 收盘价: $${point.close.toLocaleString('en-US', { maximumFractionDigits: 2 })}`,
            ...(ohlc ? [
              `BTC 最高价: $${ohlc.high.toLocaleString('en-US', { maximumFractionDigits: 2 })}`,
              `BTC 最低价: $${ohlc.low.toLocaleString('en-US', { maximumFractionDigits: 2 })}`,
            ] : []),
            `AHR999: ${point.ahr999?.toFixed(6) ?? '暂无数据'}`,
            `200 日均价: ${point.ma200 === null ? '-' : `$${point.ma200.toFixed(2)}`}`,
            ...dateMarkers.map((marker) => `${marker.kind === 'high' ? '最高价' : marker.kind === 'low' ? '最低价' : '自定义价格'}标记: $${marker.price.toLocaleString('en-US', { maximumFractionDigits: 2 })} · AHR999 ${marker.ahr999?.toFixed(6) ?? '暂无数据'}`),
          ].join('<br/>');
        },
      },
      xAxis: {
        type: 'category',
        triggerEvent: true,
        boundaryGap: false,
        data: points.map((point) => point.date),
        axisLabel: { color: '#94a3b8', hideOverlap: true },
        axisLine: { lineStyle: { color: '#475569' } },
      },
      yAxis: [
        {
          type: 'value',
          name: 'AHR999',
          position: 'left',
          scale: true,
          nameTextStyle: { color: '#38bdf8' },
          axisLabel: { color: '#94a3b8' },
          axisLine: { show: true, lineStyle: { color: '#38bdf8' } },
          splitLine: { lineStyle: { color: '#334155' } },
        },
        {
          type: 'value',
          name: 'BTC 价格 (USD)',
          position: 'right',
          scale: true,
          nameTextStyle: { color: '#f59e0b' },
          axisLabel: {
            color: '#fbbf24',
            formatter: (value: number) => `$${value.toLocaleString('en-US', { maximumFractionDigits: 0 })}`,
          },
          axisLine: { show: true, lineStyle: { color: '#f59e0b' } },
          splitLine: { show: false },
        },
      ],
      dataZoom: [
        { type: 'inside', xAxisIndex: 0, filterMode: 'filter', start: preservedStart, end: preservedEnd },
        {
          type: 'slider',
          xAxisIndex: 0,
          filterMode: 'filter',
          start: preservedStart,
          end: preservedEnd,
          height: 22,
          bottom: 24,
          borderColor: '#475569',
          backgroundColor: '#1e293b',
          fillerColor: 'rgba(56, 189, 248, 0.2)',
          handleStyle: { color: '#38bdf8' },
          textStyle: { color: '#94a3b8' },
        },
      ],
      series: [
        {
          name: 'AHR999',
          type: 'line',
          yAxisIndex: 0,
          smooth: false,
          showSymbol: false,
          connectNulls: false,
          data: points.map((point) => point.ahr999),
          lineStyle: { color: '#38bdf8', width: 2 },
          itemStyle: { color: '#38bdf8' },
          markLine: {
            symbol: 'none',
            label: { color: '#cbd5e1' },
            lineStyle: { type: 'dashed', width: 1 },
            data: [
              { yAxis: 0.45, name: '抄底参考线 0.45', lineStyle: { color: '#22c55e' } },
              { yAxis: 1.2, name: '定投参考线 1.2', lineStyle: { color: '#f59e0b' } },
            ],
          },
          areaStyle: { color: 'rgba(56, 189, 248, 0.12)' },
        },
        {
          name: 'BTC 收盘价',
          type: 'line',
          yAxisIndex: 1,
          smooth: false,
          showSymbol: false,
          data: points.map((point) => point.close),
          lineStyle: { color: '#f59e0b', width: 2 },
          itemStyle: { color: '#f59e0b' },
          markLine: {
            symbol: 'none',
            label: { color: '#cbd5e1' },
            lineStyle: { type: 'dashed', color: '#a78bfa', width: 1 },
            data: markers.map((marker) => ({
              xAxis: marker.date,
              name: `${marker.kind === 'high' ? '高' : marker.kind === 'low' ? '低' : '自定义'} ${marker.date}`,
            })),
          },
        },
        {
          name: '最高价对应 AHR999',
          type: 'scatter',
          yAxisIndex: 0,
          symbol: 'diamond',
          symbolSize: 14,
          itemStyle: { color: '#fb7185', borderColor: '#fecdd3', borderWidth: 1 },
          label: { show: true, color: '#fecdd3', formatter: '高', position: 'top' },
          data: markers.filter((marker) => marker.kind === 'high' && marker.ahr999 !== null).map((marker) => ({
            value: [marker.date, marker.ahr999],
            markerId: marker.id,
          })),
        },
        {
          name: '最低价对应 AHR999',
          type: 'scatter',
          yAxisIndex: 0,
          symbol: 'diamond',
          symbolSize: 14,
          itemStyle: { color: '#34d399', borderColor: '#a7f3d0', borderWidth: 1 },
          label: { show: true, color: '#a7f3d0', formatter: '低', position: 'bottom' },
          data: markers.filter((marker) => marker.kind === 'low' && marker.ahr999 !== null).map((marker) => ({
            value: [marker.date, marker.ahr999],
            markerId: marker.id,
          })),
        },
        {
          name: '自定义价格对应 AHR999',
          type: 'scatter',
          yAxisIndex: 0,
          symbol: 'diamond',
          symbolSize: 14,
          itemStyle: { color: '#c084fc', borderColor: '#e9d5ff', borderWidth: 1 },
          label: { show: true, color: '#e9d5ff', formatter: '自', position: 'top' },
          data: markers.filter((marker) => marker.kind === 'custom' && marker.ahr999 !== null).map((marker) => ({
            value: [marker.date, marker.ahr999],
            markerId: marker.id,
          })),
        },
      ],
      animationDuration: 500,
    }, true);

    updateYAxisExtent(Math.max(0, Math.floor(points.length * 0.7)), Math.max(0, points.length - 1));

    const handleChartClick = (params: any) => {
      const date = resolveAhr999ChartDate(params, points.map((point) => point.date));
      if (date && pointByDate.has(date)) onDateSelect?.(date);
    };
    chart.off('click');
    chart.on('click', handleChartClick);

    return () => {
      chart.off('datazoom', handleDataZoom);
      chart.off('click', handleChartClick);
    };
  }, [data, loading, markers, ohlcByDate, onDateSelect]);

  useEffect(() => {
    const chart = instanceRef.current;
    if (!chart || !focusRequest || data.length === 0) return;
    const targetIndex = data.findIndex((point) => point.date === focusRequest.date);
    if (targetIndex < 0) return;
    const currentOption = chart.getOption?.() || {};
    const currentZoom = ((currentOption as any).dataZoom as any[] | undefined)?.[0] || {};
    const currentRange = getVisibleRange(
      data.length,
      typeof currentZoom.start === 'number' ? currentZoom.start : 70,
      typeof currentZoom.end === 'number' ? currentZoom.end : 100,
      typeof currentZoom.startValue === 'number' ? currentZoom.startValue : undefined,
      typeof currentZoom.endValue === 'number' ? currentZoom.endValue : undefined,
    );
    const span = Math.max(1, currentRange.endIndex - currentRange.startIndex);
    let startIndex = targetIndex - Math.floor(span / 2);
    let endIndex = startIndex + span;
    if (startIndex < 0) { endIndex -= startIndex; startIndex = 0; }
    if (endIndex >= data.length) {
      startIndex = Math.max(0, startIndex - (endIndex - data.length + 1));
      endIndex = data.length - 1;
    }
    chart.dispatchAction({ type: 'dataZoom', startValue: startIndex, endValue: endIndex });
  }, [focusRequest, data]);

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
      <div ref={chartRef} style={{ width: '100%', height: 560 }} />
      {!loading && data.every((point) => point.ahr999 === null) && (
        <div className="absolute inset-0 flex items-center justify-center text-slate-500 text-sm pointer-events-none">
          暂无足够数据计算 AHR999，当前仅显示 BTC 价格
        </div>
      )}
    </div>
  );
};

export default Ahr999Chart;
