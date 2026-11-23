export interface BtcClosePoint {
  date: string;
  close: number;
}

export interface BtcOhlcPoint extends BtcClosePoint {
  high: number;
  low: number;
}

export type BitcoinMarkerKind = 'high' | 'low' | 'custom';

export interface BitcoinPriceMarker {
  id: string;
  date: string;
  kind: BitcoinMarkerKind;
  price: number;
  ahr999: number | null;
}

export interface Ahr999Point extends BtcClosePoint {
  ma200: number | null;
  ahr999: number | null;
}

export const AHR999_GENESIS_DATE = '2009-01-03';
export const AHR999_MA_WINDOW = 200;
export const AHR999_FIT_A = 5.84;
export const AHR999_FIT_B = -17.01;

const DAY_MS = 24 * 60 * 60 * 1000;

function dateToUtcMs(date: string): number {
  const value = Date.parse(`${date}T00:00:00Z`);
  if (!Number.isFinite(value)) throw new Error(`Invalid UTC date: ${date}`);
  return value;
}

export function computeAhr999FittedValue(date: string): number {
  const coinAgeDays = Math.floor(
    (dateToUtcMs(date) - dateToUtcMs(AHR999_GENESIS_DATE)) / DAY_MS,
  );
  if (coinAgeDays <= 0) throw new Error(`Invalid Bitcoin age for ${date}`);
  return 10 ** (AHR999_FIT_A * Math.log10(coinAgeDays) + AHR999_FIT_B);
}

export function computeAhr999Value(close: number, ma200: number, date: string): number {
  if (!Number.isFinite(close) || !Number.isFinite(ma200) || ma200 <= 0) {
    throw new Error('AHR999 inputs must be finite and ma200 must be positive');
  }
  return (close / ma200) * (close / computeAhr999FittedValue(date));
}

function average(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function computeAhr999Series(closes: BtcClosePoint[]): Ahr999Point[] {
  const sorted = [...closes]
    .filter((point) => point.date && Number.isFinite(point.close) && point.close > 0)
    .sort((left, right) => left.date.localeCompare(right.date));

  const unique = new Map<string, BtcClosePoint>();
  for (const point of sorted) unique.set(point.date, point);
  const ordered = [...unique.values()];

  return ordered.map((point, index) => {
    if (index < AHR999_MA_WINDOW - 1) {
      return { ...point, ma200: null, ahr999: null };
    }
    const ma200 = average(ordered.slice(index - AHR999_MA_WINDOW + 1, index + 1).map((item) => item.close));
    return {
      ...point,
      ma200,
      ahr999: computeAhr999Value(point.close, ma200, point.date),
    };
  });
}

