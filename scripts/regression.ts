import assert from 'node:assert/strict';
import { parseWarrantCSV } from '../server/src/services/csvParser';
import { calcCallPriceDistribution, calcStrikePriceDistribution } from '../shared/analytics';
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
  getBitcoinMarkersByDate,
  parseStoredBitcoinMarkers,
  removeBitcoinMarker,
  removeBitcoinMarkersByDate,
  serializeBitcoinMarkers,
} from '../client/src/utils/bitcoinMarkers';

const warrantCsv = [
  'DW Code\tUL\tCall/Put\tStrike Price\tMaturity\tListing\tTotal Issue Size\tO/S (%)\tIV. (%)',
  '12345\t00700\tCall\t300\t31-12-2027\t01-01-2026\t1000\t50\t32.5',
].join('\n');
const parsed = parseWarrantCSV(Buffer.from(warrantCsv, 'utf8'));
assert.equal(parsed.products.length, 1);
assert.equal(parsed.products[0].impliedVolatility, 32.5);

const base: DerivativeProduct = {
  code: '1', name: '', type: 'bull', category: 'cbbc', underlying: '00700', issuer: '',
  strikePrice: 300, callPrice: 300, maturityDate: '2027-12-31', listingDate: '2026-01-01',
  issueSize: 100, outstandingQty: 50, outstandingPct: 50, turnover: 0, lastPrice: 1,
  entitlementRatio: 1,
};
assert.equal(calcCallPriceDistribution([base]).length, 1);
assert.equal(calcCallPriceDistribution([base])[0].totalCount, 1);
assert.equal(calcStrikePriceDistribution([base]).length, 1);
assert.equal(calcStrikePriceDistribution([base])[0].totalCount, 1);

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

console.log('regression checks passed');
