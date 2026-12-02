export const COLLAPSED_STORAGE_PREFIX = 'hk-dashboard:chart-collapsed:';

export function getCollapseStorageKey(storageKey: string): string {
  return `${COLLAPSED_STORAGE_PREFIX}${storageKey}`;
}

export function readCollapsedState(storageKey: string | undefined, fallback = false): boolean {
  if (!storageKey || typeof window === 'undefined') return fallback;
  try {
    const stored = window.localStorage.getItem(getCollapseStorageKey(storageKey));
    return stored === null ? fallback : stored === 'true';
  } catch {
    return fallback;
  }
}

export function writeCollapsedState(storageKey: string | undefined, collapsed: boolean): void {
  if (!storageKey || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getCollapseStorageKey(storageKey), String(collapsed));
  } catch {
    // localStorage 不可用时保持内存中的交互状态。
  }
}
