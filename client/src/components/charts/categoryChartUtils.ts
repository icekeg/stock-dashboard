import type { DataZoomComponentOption, ECharts } from 'echarts';

export const DEFAULT_VISIBLE_CATEGORIES = 20;
export const DEFAULT_CATEGORY_ZOOM = Object.freeze({ start: 0, end: 100 });
export interface CategoryZoomRange {
  start: number;
  end: number;
}

const CATEGORY_ZOOM_STORAGE_PREFIX = 'hk-dashboard:category-zoom:';

function finitePercent(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : undefined;
}

export function normalizeCategoryZoom(value: unknown): CategoryZoomRange | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const range = value as Record<string, unknown>;
  const start = finitePercent(range.start);
  const end = finitePercent(range.end);
  if (start === undefined || end === undefined || start >= end) return undefined;
  return { start, end };
}

export function readCategoryZoom(storageKey: string): CategoryZoomRange | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    return normalizeCategoryZoom(JSON.parse(window.localStorage.getItem(`${CATEGORY_ZOOM_STORAGE_PREFIX}${storageKey}`) || 'null'));
  } catch {
    return undefined;
  }
}

export function writeCategoryZoom(storageKey: string, range: CategoryZoomRange): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${CATEGORY_ZOOM_STORAGE_PREFIX}${storageKey}`, JSON.stringify(range));
  } catch {
    // Storage may be unavailable; chart interaction must continue normally.
  }
}

export function extractCategoryZoom(params: unknown, total: number): CategoryZoomRange | undefined {
  if (!params || typeof params !== 'object' || total <= 1) return undefined;
  const event = params as Record<string, unknown>;
  const zoom = Array.isArray(event.batch) && event.batch[0] && typeof event.batch[0] === 'object'
    ? event.batch[0] as Record<string, unknown>
    : event;
  const direct = normalizeCategoryZoom({ start: zoom.start, end: zoom.end });
  if (direct) return direct;
  const startValue = finitePercent(typeof zoom.startValue === 'number' ? (zoom.startValue / (total - 1)) * 100 : undefined);
  const endValue = finitePercent(typeof zoom.endValue === 'number' ? (zoom.endValue / (total - 1)) * 100 : undefined);
  return startValue !== undefined && endValue !== undefined && startValue < endValue
    ? { start: startValue, end: endValue }
    : undefined;
}

export function getCategoryZoomFromChart(chart: ECharts, total: number): CategoryZoomRange | undefined {
  if (total <= 1) return undefined;
  const option = chart.getOption?.() as { dataZoom?: unknown };
  const dataZoom = Array.isArray(option?.dataZoom) ? option.dataZoom[0] : undefined;
  return extractCategoryZoom(dataZoom, total);
}

export function resolveCategoryZoom(
  chart: ECharts,
  storageKey: string,
  total: number,
  current?: CategoryZoomRange,
): CategoryZoomRange {
  return getCategoryZoomFromChart(chart, total)
    || current
    || readCategoryZoom(storageKey)
    || { ...DEFAULT_CATEGORY_ZOOM };
}

/**
 * Adds a horizontal category slider only when a chart has more categories than
 * can be read comfortably in the fixed-height panel.
 */
export function getCategoryDataZoom(
  total: number,
  visibleCategories = DEFAULT_VISIBLE_CATEGORIES,
  range: CategoryZoomRange = DEFAULT_CATEGORY_ZOOM,
): DataZoomComponentOption[] {
  if (total <= visibleCategories || total <= 1) return [];
  const normalized = normalizeCategoryZoom(range) || DEFAULT_CATEGORY_ZOOM;
  return [
    {
      type: 'inside',
      xAxisIndex: 0,
      filterMode: 'filter',
      start: normalized.start,
      end: normalized.end,
    },
    {
      type: 'slider',
      xAxisIndex: 0,
      filterMode: 'filter',
      start: normalized.start,
      end: normalized.end,
      height: 18,
      bottom: 8,
      borderColor: '#475569',
      backgroundColor: '#1e293b',
      fillerColor: 'rgba(56, 189, 248, 0.2)',
      handleStyle: { color: '#38bdf8' },
      textStyle: { color: '#94a3b8' },
    },
  ];
}

export function resolveCategoryIndex(params: unknown, labels: readonly string[]): number | undefined {
  if (!params || typeof params !== 'object') return undefined;
  const event = params as Record<string, unknown>;
  const data = event.data && typeof event.data === 'object'
    ? event.data as Record<string, unknown>
    : undefined;
  const candidates = [event.name, event.axisValue, data?.name];
  for (const candidate of candidates) {
    if (typeof candidate !== 'string') continue;
    const index = labels.indexOf(candidate);
    if (index >= 0) return index;
  }

  if (typeof event.dataIndex === 'number' && Number.isInteger(event.dataIndex)) {
    return event.dataIndex >= 0 && event.dataIndex < labels.length ? event.dataIndex : undefined;
  }
  return undefined;
}

/** Keep bars above statistical overlays in ECharts hit testing. */
export const BAR_SERIES_INTERACTION = {
  z: 10,
  silent: false,
} as const;

/** Overlay lines remain visible and tooltip-enabled without stealing bar clicks. */
export const OVERLAY_LINE_INTERACTION = {
  z: 20,
  silent: true,
} as const;
