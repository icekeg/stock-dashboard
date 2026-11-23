export interface VisibleRange {
  startIndex: number;
  endIndex: number;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' ? value as Record<string, unknown> : null;
}

function addDateCandidates(target: unknown[], value: unknown): void {
  if (Array.isArray(value)) {
    target.push(value[0], ...value);
    return;
  }
  target.push(value);
}

export function resolveAhr999ChartDate(params: unknown, dates: readonly string[]): string | undefined {
  const event = asRecord(params);
  if (!event) return undefined;
  const availableDates = new Set(dates);
  const data = asRecord(event.data);
  const candidates: unknown[] = [];
  addDateCandidates(candidates, event.value);
  addDateCandidates(candidates, event.name);
  addDateCandidates(candidates, data?.value);
  addDateCandidates(candidates, data?.coord);
  addDateCandidates(candidates, data?.xAxis);
  addDateCandidates(candidates, data?.name);
  addDateCandidates(candidates, data?.markerId);

  for (const candidate of candidates) {
    if (typeof candidate !== 'string') continue;
    if (availableDates.has(candidate)) return candidate;
    const embeddedDate = candidate.match(/\d{4}-\d{2}-\d{2}/)?.[0];
    if (embeddedDate && availableDates.has(embeddedDate)) return embeddedDate;
  }

  if (event.componentType === 'xAxis' && typeof event.value === 'number') {
    return dates[Math.round(event.value)];
  }
  return undefined;
}

export function getPaddedExtent(values: number[], fallback: [number, number]): [number, number] {
  const finiteValues = values.filter((value) => Number.isFinite(value));
  if (finiteValues.length === 0) return fallback;

  const min = Math.min(...finiteValues);
  const max = Math.max(...finiteValues);
  if (min === max) {
    const padding = Math.max(Math.abs(min) * 0.05, min === 0 ? 1 : 0.5);
    return [min - padding, max + padding];
  }

  const padding = (max - min) * 0.05;
  return [min - padding, max + padding];
}

export function getVisibleRange(
  total: number,
  start?: number,
  end?: number,
  startValue?: number,
  endValue?: number,
): VisibleRange {
  if (total <= 0) return { startIndex: 0, endIndex: 0 };

  const startIndex = Number.isFinite(startValue)
    ? Math.round(startValue as number)
    : Math.round(((start ?? 0) / 100) * (total - 1));
  const endIndex = Number.isFinite(endValue)
    ? Math.round(endValue as number)
    : Math.round(((end ?? 100) / 100) * (total - 1));

  return {
    startIndex: Math.max(0, Math.min(startIndex, total - 1)),
    endIndex: Math.max(0, Math.min(Math.max(startIndex, endIndex), total - 1)),
  };
}
