/**
 * 到期分布曲线：窝轮 / 牛熊证 两张子图共享的常量、类型定义与格式化 helper。
 * 抽离目的：避免两个子组件复制粘贴相同的视觉/文案逻辑。
 */

/** 系列图标类型 */
export type SeriesIconType = 'bar' | 'line' | 'dashed' | 'dashDot';

/** 系列元信息（用于 checkbox 面板图例） */
export interface SeriesMeta {
  /** 唯一标识（visibility map 的 key） */
  key: string;
  /** 图例/系列名称 */
  name: string;
  /** 颜色 */
  color: string;
  /** 图标类型（决定 checkbox 左侧图例的形态） */
  icon: SeriesIconType;
}

/**
 * ECharts `connect` 分组 id。两个子图在 `onChartReady` 时把 chart.group 赋值为此常量，
 * 容器组件在 mount 时调用 `echarts.connect(EXPIRY_DISTRIBUTION_GROUP)`，
 * 即可实现 tooltip / axisPointer / dataZoom 的跨实例联动。
 */
export const EXPIRY_DISTRIBUTION_GROUP = 'expiry-distribution';

/** 点划线（dashDot）的 ECharts lineStyle.type 配置。与 spec 保持完全一致。 */
export const DASH_DOT_PATTERN = [10, 3, 3, 3] as const;

/** Fill missing weighted strike values without extrapolating a new trend. */
export function fillWeightedStrikeValues(values: readonly number[]): number[] {
  const result = values.map(value => Number.isFinite(value) ? Number(value.toFixed(2)) : 0);
  const valid = result
    .map((value, index) => value > 0 ? index : -1)
    .filter(index => index >= 0);
  if (valid.length === 0) return result;
  const first = valid[0];
  const last = valid[valid.length - 1];
  for (let i = 0; i < first; i += 1) result[i] = result[first];
  for (let i = last + 1; i < result.length; i += 1) result[i] = result[last];
  for (let j = 0; j < valid.length - 1; j += 1) {
    const left = valid[j];
    const right = valid[j + 1];
    const leftValue = result[left];
    const rightValue = result[right];
    for (let i = left + 1; i < right; i += 1) {
      const ratio = (i - left) / (right - left);
      result[i] = Number((leftValue + (rightValue - leftValue) * ratio).toFixed(2));
    }
  }
  return result;
}

// ========== 格式化 helper ==========

/** 大数值格式化为「亿 / 万 / 原值」 */
export function formatValue(value: number): string {
  if (value >= 1e8) return `${(value / 1e8).toFixed(2)}亿`;
  if (value >= 1e4) return `${(value / 1e4).toFixed(1)}万`;
  return value.toLocaleString('zh-CN');
}

/** 正股数（股） */
export function formatQty(value: number): string {
  if (value >= 1e8) return `${(value / 1e8).toFixed(2)}亿股`;
  if (value >= 1e4) return `${(value / 1e4).toFixed(1)}万股`;
  return `${value.toLocaleString('zh-CN')}股`;
}

/** 加权行权价：两位小数 */
export function formatPrice(value: number): string {
  return value.toFixed(2);
}

// ========== 共享视觉常量 ==========

/** 深色面板背景与边框色（tooltip 背景等） */
export const PANEL_COLORS = {
  tooltipBg: 'rgba(30,41,59,0.95)',
  tooltipBorder: '#475569',
  axisLine: '#475569',
  splitLine: '#334155',
  axisLabel: '#94a3b8',
  legendActive: '#cbd5e1',
  legendInactive: '#64748b',
  legendOffColor: '#475569',
} as const;

/**
 * 通用 tooltip formatter：根据系列名称关键字自动选择量纲。
 * - 「街货总值」→ formatValue
 * - 「正股数」→ formatQty
 * - 「街货总量」→ formatValue + '份'（CBBC 份数）
 * - 「行权价」→ formatPrice
 * - 其他 → 「N 个」
 */
export function buildTooltipFormatter() {
  return (params: any) => {
    const list = Array.isArray(params) ? params : [params];
    const date = list[0]?.axisValue || '';
    let html = `<div style="font-weight:600;margin-bottom:6px;border-bottom:1px solid ${PANEL_COLORS.tooltipBorder};padding-bottom:4px">${date}</div>`;
    for (const p of list) {
      const rawValue = p.data && typeof p.data === 'object' && 'rawValue' in p.data
        ? p.data.rawValue
        : p.value;
      if (rawValue == null) continue;
      const marker = p.marker;
      const name: string = p.seriesName || '';
      let val: string;
      if (name.includes('正股价格')) {
        const sourceDate = p.data && typeof p.data === 'object' && 'sourceDate' in p.data
          ? `（来源 ${String(p.data.sourceDate)}）`
          : '';
        val = `${formatPrice(Number(rawValue))}${sourceDate}`;
      } else if (name.includes('街货总值')) {
        val = formatValue(rawValue);
      } else if (name.includes('正股数')) {
        val = formatQty(rawValue);
      } else if (name.includes('街货总量')) {
        val = `${formatValue(rawValue)}份`;
      } else if (name.includes('行权价')) {
        val = formatPrice(rawValue);
      } else {
        val = `${rawValue} 个`;
      }
      html += `${marker} ${name}: ${val}<br/>`;
    }
    return html;
  };
}
