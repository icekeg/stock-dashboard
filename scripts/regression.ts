import assert from 'node:assert/strict';
import { parseWarrantCSV } from '../server/src/services/csvParser';
import { CBBC_CALL_PRICE_BIN_SIZE, calcCallPriceDistribution, calcExpiryComparison, calcStrikePriceDistribution, getLatestUnderlyingPrice, hasFixedCbbcCallPriceBins } from '../shared/analytics';
import { filterProducts } from '../client/src/utils/filter';
import { DEFAULT_FILTER, DerivativeProduct } from '../shared/types';
import { hongKongDateString, isIsoDate } from '../shared/date';
import {
  AHR999_MA_WINDOW,
  computeAhr999FittedValue,
  computeAhr999Value,
  computeAhr999Series,
} from '../shared/bitcoin';
import { parseAhr999Csv, parseBinanceOhlcRow } from '../server/src/services/bitcoinService';
import { getPaddedExtent, getVisibleRange, resolveAhr999ChartDate } from '../client/src/components/charts/ahr999ChartUtils';
import {
  BAR_SERIES_INTERACTION,
  DEFAULT_CATEGORY_ZOOM,
  getCategoryDataZoom,
  normalizeCategoryZoom,
  OVERLAY_LINE_INTERACTION,
  extractCategoryZoom,
  resolveCategoryIndex,
} from '../client/src/components/charts/categoryChartUtils';
import {
  getBitcoinMarkersByDate,
  parseStoredBitcoinMarkers,
  removeBitcoinMarker,
  removeBitcoinMarkersByDate,
  serializeBitcoinMarkers,
} from '../client/src/utils/bitcoinMarkers';
import { getCollapseStorageKey, readCollapsedState, writeCollapsedState } from '../client/src/components/charts/collapseState';
import { fillWeightedStrikeValues } from '../client/src/components/charts/expiryDistribution.shared';
import { readSeriesVisibility, writeSeriesVisibility } from '../client/src/components/charts/seriesVisibility';
import { calculateHistoricalExpiryWarrantStats } from '../server/src/services/historicalExpiryWarrantService';

const warrantCsv = [
  'DW Code\tUL\tCall/Put\tStrike Price\tMaturity\tListing\tTotal Issue Size\tO/S (%)\tIV. (%)\tUL Price',
  '12345\t00700\tCall\t300\t31-12-2027\t01-01-2026\t1000\t50\t32.5\t305.5',
].join('\n');
const parsed = parseWarrantCSV(Buffer.from(warrantCsv, 'utf8'));
assert.equal(parsed.products.length, 1);
assert.equal(parsed.products[0].impliedVolatility, 32.5);
assert.equal(parsed.products[0].underlyingPrice, 305.5);

const base: DerivativeProduct = {
  code: '1', name: '', type: 'bull', category: 'cbbc', underlying: '00700', issuer: '',
  strikePrice: 300, callPrice: 300, maturityDate: '2027-12-31', listingDate: '2026-01-01',
  issueSize: 100, outstandingQty: 50, outstandingPct: 50, turnover: 0, lastPrice: 1,
  entitlementRatio: 1,
};
assert.equal(calcCallPriceDistribution([base]).length, 1);
assert.equal(calcCallPriceDistribution([base])[0].totalCount, 1);
assert.equal(calcCallPriceDistribution([base])[0].rangeMax - calcCallPriceDistribution([base])[0].rangeMin, CBBC_CALL_PRICE_BIN_SIZE);
const callPriceSpread = calcCallPriceDistribution([
  { ...base, code: 'low-call', callPrice: 258 },
  { ...base, code: 'high-call', callPrice: 820 },
]);
assert.ok(callPriceSpread.length > 0);
assert.equal(callPriceSpread.every((item) => item.rangeMax - item.rangeMin === CBBC_CALL_PRICE_BIN_SIZE), true);
assert.equal(callPriceSpread[0].rangeMin, 240);
assert.equal(callPriceSpread[callPriceSpread.length - 1].rangeMax, 820);
assert.equal(hasFixedCbbcCallPriceBins(callPriceSpread), true);
assert.equal(hasFixedCbbcCallPriceBins([
  { ...callPriceSpread[0], rangeLabel: '250-300', rangeMin: 250, rangeMax: 300 },
]), false);
assert.equal(calcStrikePriceDistribution([base]).length, 1);
assert.equal(calcStrikePriceDistribution([base])[0].totalCount, 1);

const comparisonProducts: DerivativeProduct[] = [
  { ...base, code: 'put-1', category: 'warrant', type: 'put', strikePrice: 295, maturityDate: '2027-12-31', outstandingQty: 200, entitlementRatio: 2, underlyingPrice: 300 },
  { ...base, code: 'put-2', category: 'warrant', type: 'put', strikePrice: 330, maturityDate: '2028-01-31', outstandingQty: 100, entitlementRatio: 1, underlyingPrice: 300 },
  { ...base, code: 'bull-1', category: 'cbbc', type: 'bull', callPrice: 298, outstandingQty: 500, entitlementRatio: 5, underlyingPrice: 300 },
  { ...base, code: 'bull-2', category: 'cbbc', type: 'bull', callPrice: 350, outstandingQty: 900, entitlementRatio: 3, underlyingPrice: 300 },
];
const comparison = calcExpiryComparison(comparisonProducts, 'put', 'bull', 290, 310);
assert.deepEqual(comparison.map(item => item.date), ['2027-12-31']);
assert.equal(comparison[0].warrantCount, 1);
assert.equal(comparison[0].warrantStreetQtyShares, 100);
assert.equal(comparison[0].cbbcStreetQtyShares, 100);
assert.equal(getLatestUnderlyingPrice(comparisonProducts), 300);

const historicalStats = calculateHistoricalExpiryWarrantStats([
  { ...base, category: 'warrant', type: 'call', outstandingQty: 200, entitlementRatio: 2, strikePrice: 300 },
  { ...base, category: 'warrant', type: 'put', outstandingQty: 100, entitlementRatio: 1, strikePrice: 330 },
]);
assert.deepEqual(historicalStats, {
  callWarrantCount: 1,
  putWarrantCount: 1,
  callStreetQtyShares: 100,
  putStreetQtyShares: 100,
  callWarrantWeightedStrike: 300,
  putWarrantWeightedStrike: 330,
});

const missingCall = { ...base, callPrice: undefined };
const criteria = { ...DEFAULT_FILTER, callPriceMin: 100 };
assert.equal(filterProducts([missingCall], criteria).length, 0);
assert.equal(filterProducts([{ ...base, maturityDate: '2025-01-01' }], DEFAULT_FILTER, null).length, 1);
assert.equal(isIsoDate('2026-02-29'), false);
assert.match(hongKongDateString(), /^\d{4}-\d{2}-\d{2}$/);

const seed = parseAhr999Csv([
  'date,close,ma200,ahr999,quantile5y,windowKind',
  '2017-08-17,4285.08,,,,insufficient_samples',
  '2017-08-18,4108.37,,,,insufficient_samples',
].join('\n'));
assert.deepEqual(seed, [
  { date: '2017-08-17', close: 4285.08 },
  { date: '2017-08-18', close: 4108.37 },
]);

assert.deepEqual(parseBinanceOhlcRow('2021-05-10', [Date.parse('2021-05-10T00:00:00Z'), '55000', '59500', '53000', '56000']), {
  date: '2021-05-10', high: 59500, low: 53000, close: 56000,
});

const syntheticStart = new Date('2017-01-01T00:00:00Z');
const syntheticCloses = Array.from({ length: AHR999_MA_WINDOW }, (_, index) => {
  const date = new Date(syntheticStart);
  date.setUTCDate(date.getUTCDate() + index);
  return { date: date.toISOString().slice(0, 10), close: 100 };
});
const ahrSeries = computeAhr999Series([...syntheticCloses, syntheticCloses[0]]);
assert.equal(ahrSeries.length, AHR999_MA_WINDOW);
assert.equal(ahrSeries[AHR999_MA_WINDOW - 2].ahr999, null);
assert.equal(ahrSeries[AHR999_MA_WINDOW - 1].ma200, 100);
assert.equal(
  ahrSeries[AHR999_MA_WINDOW - 1].ahr999,
  100 / computeAhr999FittedValue('2017-07-19'),
);
assert.equal(new Set(ahrSeries.map((point) => point.date)).size, ahrSeries.length);
const customPrice = 150;
assert.equal(
  computeAhr999Value(customPrice, ahrSeries[AHR999_MA_WINDOW - 1].ma200!, ahrSeries[AHR999_MA_WINDOW - 1].date),
  (customPrice / 100) * (customPrice / computeAhr999FittedValue('2017-07-19')),
);

assert.deepEqual(getVisibleRange(100, 25, 75), { startIndex: 25, endIndex: 74 });
assert.deepEqual(getVisibleRange(100, undefined, undefined, 10, 20), { startIndex: 10, endIndex: 20 });
assert.deepEqual(getPaddedExtent([100, 100], [0, 1]), [95, 105]);
assert.deepEqual(getPaddedExtent([], [0, 1]), [0, 1]);
const storedMarkers = parseStoredBitcoinMarkers(JSON.stringify([
  { date: '2021-05-10', kind: 'high', price: 59500 },
  { date: '2021-05-10', kind: 'low', price: 53400 },
  { date: '2021-05-10', kind: 'custom', price: 56000 },
  { date: 'invalid', kind: 'custom', price: -1 },
]));
assert.equal(storedMarkers.length, 3);
assert.equal(storedMarkers[2].id, '2021-05-10-custom');
assert.deepEqual(parseStoredBitcoinMarkers(serializeBitcoinMarkers(storedMarkers)).map(({ date, kind, price }) => ({ date, kind, price })), [
  { date: '2021-05-10', kind: 'high', price: 59500 },
  { date: '2021-05-10', kind: 'low', price: 53400 },
  { date: '2021-05-10', kind: 'custom', price: 56000 },
]);
assert.deepEqual(
  removeBitcoinMarker(storedMarkers, '2021-05-10-low').map(({ id }) => id),
  ['2021-05-10-high', '2021-05-10-custom'],
);
assert.deepEqual(
  removeBitcoinMarkersByDate([
    ...storedMarkers,
    { id: '2021-05-11-high', date: '2021-05-11', kind: 'high', price: 60000, ahr999: null },
  ], '2021-05-10').map(({ id }) => id),
  ['2021-05-11-high'],
);
assert.deepEqual(
  getBitcoinMarkersByDate([
    ...storedMarkers,
    { id: '2021-05-11-high', date: '2021-05-11', kind: 'high', price: 60000, ahr999: null },
  ], '2021-05-10').map(({ id }) => id),
  ['2021-05-10-high', '2021-05-10-low', '2021-05-10-custom'],
);
const chartDates = ['2021-05-09', '2021-05-10', '2021-05-11'];
assert.equal(resolveAhr999ChartDate({ componentType: 'xAxis', value: 1 }, chartDates), '2021-05-10');
assert.equal(resolveAhr999ChartDate({ componentType: 'series', value: ['2021-05-10', 1.2] }, chartDates), '2021-05-10');
assert.equal(resolveAhr999ChartDate({ name: '高 2021-05-10', data: { markerId: '2021-05-10-high' } }, chartDates), '2021-05-10');
assert.equal(resolveAhr999ChartDate({ name: 'not-a-date' }, chartDates), undefined);
assert.deepEqual(DEFAULT_CATEGORY_ZOOM, { start: 0, end: 100 });
assert.deepEqual(getCategoryDataZoom(20), []);
const longCategoryZoom = getCategoryDataZoom(41);
assert.equal(longCategoryZoom.length, 2);
assert.equal(longCategoryZoom[0].type, 'inside');
assert.equal(longCategoryZoom[1].type, 'slider');
assert.equal(longCategoryZoom[0].start, 0);
assert.equal(longCategoryZoom[0].end, 100);
const savedCategoryZoom = getCategoryDataZoom(41, 20, { start: 25, end: 75 });
assert.equal(savedCategoryZoom[0].start, 25);
assert.equal(savedCategoryZoom[1].end, 75);
assert.deepEqual(normalizeCategoryZoom({ start: -10, end: 120 }), { start: 0, end: 100 });
assert.equal(normalizeCategoryZoom({ start: 60, end: 40 }), undefined);
assert.deepEqual(extractCategoryZoom({ start: 10, end: 80 }, 41), { start: 10, end: 80 });
assert.deepEqual(extractCategoryZoom({ startValue: 10, endValue: 30 }, 41), { start: 25, end: 75 });
assert.equal(OVERLAY_LINE_INTERACTION.z > BAR_SERIES_INTERACTION.z, true);
assert.equal(BAR_SERIES_INTERACTION.silent, false);
assert.equal(OVERLAY_LINE_INTERACTION.silent, true);
assert.equal(resolveCategoryIndex({ name: '20-40', dataIndex: 0 }, ['10-20', '20-40']), 1);
assert.equal(resolveCategoryIndex({ dataIndex: 1 }, ['10-20', '20-40']), 1);
assert.equal(resolveCategoryIndex({ name: 'missing', dataIndex: 99 }, ['10-20', '20-40']), undefined);
assert.equal(getCollapseStorageKey('callprice'), 'hk-dashboard:chart-collapsed:callprice');
assert.equal(readCollapsedState(undefined, true), true);
assert.doesNotThrow(() => writeCollapsedState(undefined, true));
const originalWindow = (globalThis as any).window;
const localStore = new Map<string, string>();
(globalThis as any).window = { localStorage: {
  getItem: (key: string) => localStore.get(key) ?? null,
  setItem: (key: string, value: string) => localStore.set(key, value),
} };
assert.equal(readCollapsedState('callprice', false), false);
writeCollapsedState('callprice', true);
assert.equal(readCollapsedState('callprice', false), true);
(globalThis as any).window = { localStorage: {
  getItem: (key: string) => localStore.get(key) ?? null,
  setItem: (key: string, value: string) => localStore.set(key, value),
} };
assert.deepEqual(fillWeightedStrikeValues([320, 0, 0, 340]), [320, 326.67, 333.33, 340]);
assert.deepEqual(fillWeightedStrikeValues([0, 0, 320, 340]), [320, 320, 320, 340]);
assert.deepEqual(fillWeightedStrikeValues([320, 340, 0, 0]), [320, 340, 340, 340]);
assert.deepEqual(fillWeightedStrikeValues([0, 0]), [0, 0]);
const visibilityDefaults = { call: true, put: true };
assert.deepEqual(readSeriesVisibility('expiry-warrant', visibilityDefaults), visibilityDefaults);
writeSeriesVisibility('expiry-warrant', { call: false, put: true, unknown: false });
assert.deepEqual(readSeriesVisibility('expiry-warrant', visibilityDefaults), { call: false, put: true });
(globalThis as any).window.localStorage.setItem('hk-dashboard:chart-visibility:expiry-warrant', '{bad');
assert.deepEqual(readSeriesVisibility('expiry-warrant', visibilityDefaults), visibilityDefaults);
(globalThis as any).window = originalWindow;

console.log('regression checks passed');
