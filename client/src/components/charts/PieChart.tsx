import React, { useEffect, useRef } from 'react';
import * as echarts from 'echarts';
import { TypeRatio, WeightedRatio, TYPE_COLORS, ProductType } from '@shared/types';

interface PieChartProps {
  title: string;
  data: TypeRatio[] | WeightedRatio[];
  /** 是否为加权值模式（显示金额） */
  weighted?: boolean;
  loading?: boolean;
}

function formatValue(value: number): string {
  if (value >= 1e8) return `${(value / 1e8).toFixed(2)}亿`;
  if (value >= 1e4) return `${(value / 1e4).toFixed(1)}万`;
  return value.toLocaleString('zh-CN');
}

/**
 * 占比饼图组件
 * 用于展示数量占比和街货量加权占比
 */
const PieChart: React.FC<PieChartProps> = ({ title, data, weighted = false, loading = false }) => {
  const chartRef = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<echarts.ECharts>();

  useEffect(() => {
    if (!chartRef.current) return;

    if (!instanceRef.current) {
      instanceRef.current = echarts.init(chartRef.current);
    }

    const chart = instanceRef.current;

    if (loading) {
      chart.showLoading('default', {
        text: '加载中...',
        maskColor: 'rgba(255, 255, 255, 0.8)',
      });
      return;
    }

    chart.hideLoading();

    const getItemValue = (d: TypeRatio | WeightedRatio) => (
      weighted ? (d as WeightedRatio).weightedValue : (d as TypeRatio).count
    );

    const seriesData = data
      .filter(d => getItemValue(d) > 0)
      .map(d => ({
        name: d.label,
        value: getItemValue(d),
        itemStyle: {
          color: TYPE_COLORS[d.type as ProductType],
        },
      }));

    const option: echarts.EChartsOption = {
      title: {
        text: title,
        left: 'center',
        textStyle: { fontSize: 14, fontWeight: 600, color: '#e2e8f0' },
      },
      tooltip: {
        trigger: 'item',
        backgroundColor: 'rgba(30,41,59,0.95)',
        borderColor: '#475569',
        textStyle: { color: '#e2e8f0' },
        formatter: (params: any) => {
          const value = weighted ? formatValue(params.value) : `${params.value} 个`;
          return `${params.name}<br/>${value} (${params.percent}%)`;
        },
      },
      legend: {
        orient: 'horizontal',
        bottom: 0,
        textStyle: { fontSize: 12, color: '#94a3b8' },
      },
      series: [
        {
          type: 'pie',
          radius: ['40%', '70%'],
          center: ['50%', '48%'],
          avoidLabelOverlap: true,
          itemStyle: {
            borderRadius: 6,
            borderColor: '#1e293b',
            borderWidth: 2,
          },
          label: {
            show: true,
            formatter: '{d}%',
            fontSize: 12,
            color: '#cbd5e1',
          },
          emphasis: {
            label: { show: true, fontSize: 14, fontWeight: 'bold' },
            itemStyle: { shadowBlur: 10, shadowOffsetX: 0, shadowColor: 'rgba(0, 0, 0, 0.2)' },
          },
          data: seriesData,
          animationType: 'scale',
          animationEasing: 'elasticOut',
        },
      ],
    };

    chart.setOption(option, true);

    return () => {};
  }, [data, title, weighted, loading]);

  // 响应窗口大小变化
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
      <div ref={chartRef} style={{ width: '100%', height: 320 }} />
      {!loading && data.every(d => (weighted ? (d as WeightedRatio).weightedValue : (d as TypeRatio).count) === 0) && (
        <div className="absolute inset-0 flex items-center justify-center text-slate-500 text-sm pointer-events-none">
          暂无数据
        </div>
      )}
    </div>
  );
};

export default PieChart;
