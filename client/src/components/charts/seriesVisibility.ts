export const SERIES_VISIBILITY_STORAGE_PREFIX = 'hk-dashboard:chart-visibility:';

function storageKey(chartKey: string): string {
  return `${SERIES_VISIBILITY_STORAGE_PREFIX}${chartKey}`;
}

export function readSeriesVisibility(
  chartKey: string,
  defaults: Record<string, boolean>,
): Record<string, boolean> {
  const result = { ...defaults };
  if (typeof window === 'undefined') return result;
  try {
    const raw = window.localStorage.getItem(storageKey(chartKey));
    if (!raw) return result;
    const stored: unknown = JSON.parse(raw);
    if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return result;
    for (const key of Object.keys(defaults)) {
      const value = (stored as Record<string, unknown>)[key];
      if (typeof value === 'boolean') result[key] = value;
    }
  } catch {
    // localStorage 不可用或内容损坏时保持默认全部显示。
  }
  return result;
}

export function writeSeriesVisibility(chartKey: string, visibility: Record<string, boolean>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(storageKey(chartKey), JSON.stringify(visibility));
  } catch {
    // localStorage 不可用时保持内存中的交互状态。
  }
}

