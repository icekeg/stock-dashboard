import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Ahr999Chart from '../components/charts/Ahr999Chart';
import { Ahr999ApiResponse, fetchAhr999, fetchBitcoinOhlc } from '../services/api';
import { BitcoinMarkerKind, BitcoinPriceMarker, BtcOhlcPoint, computeAhr999Value } from '@shared/bitcoin';
import {
  MARKERS_STORAGE_KEY,
  getBitcoinMarkersByDate,
  parseStoredBitcoinMarkers,
  removeBitcoinMarker,
  removeBitcoinMarkersByDate,
  serializeBitcoinMarkers,
} from '../utils/bitcoinMarkers';

interface BitcoinPageProps {
  onBack: () => void;
}

const BitcoinPage: React.FC<BitcoinPageProps> = ({ onBack }) => {
  const [result, setResult] = useState<Ahr999ApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [customPrice, setCustomPrice] = useState('');
  const [markerDate, setMarkerDate] = useState('');
  const [markerKind, setMarkerKind] = useState<BitcoinMarkerKind>('high');
  const [markerCustomPrice, setMarkerCustomPrice] = useState('');
  const [markers, setMarkers] = useState<BitcoinPriceMarker[]>([]);
  const [ohlcByDate, setOhlcByDate] = useState<Record<string, BtcOhlcPoint>>({});
  const [markerLoading, setMarkerLoading] = useState(false);
  const [markerError, setMarkerError] = useState<string | null>(null);
  const [focusRequest, setFocusRequest] = useState<{ date: string; token: number } | null>(null);
  const [markersHydrated, setMarkersHydrated] = useState(false);

  const load = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true); else setLoading(true);
    setError(null);
    try {
      setResult(await fetchAhr999(refresh));
    } catch (err) {
      setError((err as Error).message || 'AHR999 数据加载失败');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    try {
      setMarkers(parseStoredBitcoinMarkers(window.localStorage.getItem(MARKERS_STORAGE_KEY)));
    } catch {
      window.localStorage.removeItem(MARKERS_STORAGE_KEY);
    } finally {
      setMarkersHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!markersHydrated) return;
    window.localStorage.setItem(MARKERS_STORAGE_KEY, serializeBitcoinMarkers(markers));
  }, [markers, markersHydrated]);

  const latest = result?.data[result.data.length - 1];
  const firstDate = result?.data[0]?.date || '';

  useEffect(() => {
    if (!markerDate && latest?.date) setMarkerDate(latest.date);
  }, [latest?.date, markerDate]);

  useEffect(() => {
    if (!result) return;
    const points = new Map(result.data.map((point) => [point.date, point]));
    setMarkers((current) => current.map((marker) => {
      const point = points.get(marker.date);
      if (!point || point.ma200 === null) return { ...marker, ahr999: null };
      return { ...marker, ahr999: computeAhr999Value(marker.price, point.ma200, marker.date) };
    }));
  }, [result]);

  useEffect(() => {
    if (!result || markers.length === 0) return;
    const pendingDates = [...new Set(markers
      .filter((marker) => marker.kind !== 'custom' && !ohlcByDate[marker.date])
      .map((marker) => marker.date))];
    if (pendingDates.length === 0) return;
    void Promise.allSettled(pendingDates.map(async (date) => ({ date, data: (await fetchBitcoinOhlc(date)).data })))
      .then((responses) => {
        const loaded = responses.reduce<Record<string, BtcOhlcPoint>>((accumulator, response) => {
          if (response.status === 'fulfilled') accumulator[response.value.date] = response.value.data;
          return accumulator;
        }, {});
        if (Object.keys(loaded).length > 0) {
          setOhlcByDate((current) => ({ ...current, ...loaded }));
          setMarkers((current) => current.map((marker) => {
            const ohlc = loaded[marker.date];
            const point = result.data.find((item) => item.date === marker.date);
            if (!ohlc || marker.kind === 'custom') return marker;
            const price = marker.kind === 'high' ? ohlc.high : ohlc.low;
            return {
              ...marker,
              price,
              ahr999: point?.ma200 === null || !point ? null : computeAhr999Value(price, point.ma200, marker.date),
            };
          }));
        }
      });
  }, [markers, ohlcByDate, result]);

  const handleDateSelect = useCallback((date: string) => {
    setMarkerDate(date);
    setMarkerError(null);
  }, []);

  const addMarker = useCallback(async () => {
    setMarkerError(null);
    if (!result || !markerDate) {
      setMarkerError('请先选择有效日期');
      return;
    }
    const point = result.data.find((item) => item.date === markerDate);
    if (!point) {
      setMarkerError('只能选择图表中已有的 UTC 日线日期');
      return;
    }

    setMarkerLoading(true);
    try {
      let ohlc = ohlcByDate[markerDate];
      if (markerKind !== 'custom' && !ohlc) {
        ohlc = (await fetchBitcoinOhlc(markerDate)).data;
        setOhlcByDate((current) => ({ ...current, [markerDate]: ohlc! }));
      }
      const price = markerKind === 'custom'
        ? Number(markerCustomPrice)
        : markerKind === 'high' ? ohlc!.high : ohlc!.low;
      if (!Number.isFinite(price) || price <= 0) {
        setMarkerError('请输入有效的正数自定义价格');
        return;
      }
      const marker: BitcoinPriceMarker = {
        id: `${markerDate}-${markerKind}`,
        date: markerDate,
        kind: markerKind,
        price,
        ahr999: point.ma200 === null ? null : computeAhr999Value(price, point.ma200, markerDate),
      };
      setMarkers((current) => [
        ...current.filter((item) => item.id !== marker.id),
        marker,
      ].sort((left, right) => left.date.localeCompare(right.date) || left.kind.localeCompare(right.kind)));
      setFocusRequest({ date: markerDate, token: Date.now() });
    } catch (err) {
      setMarkerError((err as Error).message || '当天 OHLC 数据加载失败');
    } finally {
      setMarkerLoading(false);
    }
  }, [markerDate, markerKind, markerCustomPrice, ohlcByDate, result]);

  const removeMarker = useCallback((id: string) => {
    setMarkers((current) => removeBitcoinMarker(current, id));
  }, []);

  const removeMarkersByDate = useCallback((date: string) => {
    setMarkers((current) => removeBitcoinMarkersByDate(current, date));
  }, []);

  const selectedDateMarkers = useMemo(
    () => getBitcoinMarkersByDate(markers, markerDate),
    [markerDate, markers],
  );

  const customCalculation = useMemo(() => {
    if (!customPrice.trim()) return { value: null, error: null };
    const price = Number(customPrice);
    if (!Number.isFinite(price) || price <= 0) {
      return { value: null, error: '请输入有效的正数价格' };
    }
    if (!latest || latest.ma200 === null) {
      return { value: null, error: '当前数据不足 200 日，暂时无法计算' };
    }
    try {
      return { value: computeAhr999Value(price, latest.ma200, latest.date), error: null };
    } catch {
      return { value: null, error: '当前价格无法计算 AHR999' };
    }
  }, [customPrice, latest]);

  return (
    <div className="min-h-screen bg-slate-900 text-slate-200">
      <header className="bg-slate-800 border-b border-slate-700 shadow-lg">
        <div className="max-w-[1440px] mx-auto px-6 py-4 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs text-sky-300 uppercase tracking-widest">Bitcoin Analytics</p>
            <h1 className="text-lg font-bold">比特币 AHR999 分析</h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => void load(true)}
              disabled={refreshing || loading}
              className="px-3 py-1.5 text-sm bg-blue-600 hover:bg-blue-700 rounded-lg disabled:opacity-50"
            >
              {refreshing ? '更新中...' : '更新数据'}
            </button>
            <button
              onClick={onBack}
              className="px-3 py-1.5 text-sm bg-slate-600 hover:bg-slate-500 rounded-lg"
            >
              港股衍生品
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1440px] mx-auto px-6 py-6 space-y-4">
        {error && (
          <div className="bg-red-900/30 border border-red-700/60 rounded-xl p-4 flex items-center justify-between gap-4">
            <span className="text-sm text-red-300">{error}</span>
            <button onClick={() => void load(true)} className="text-sm text-red-200 underline">重试</button>
          </div>
        )}
        {result?.stale && (
          <div className="bg-amber-900/30 border border-amber-700/60 rounded-xl p-3 text-sm text-amber-300">
            当前显示本地缓存数据，最近数据日期：{result.dataDate}
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
          <span>数据日期：{latest?.date || '加载中'} · UTC 日线</span>
          <span>来源：ahr999-dataset / Binance BTCUSDT · CC BY 4.0</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-slate-800 rounded-xl border border-slate-700 p-5">
            <p className="text-xs uppercase tracking-wider text-slate-400">最新比特币价格</p>
            <div className="mt-2 flex items-baseline gap-3">
              <span className="text-2xl font-semibold text-sky-300">
                {result?.latestQuote ? `$${result.latestQuote.price.toLocaleString('en-US', { maximumFractionDigits: 2 })}` : '—'}
              </span>
              <span className="text-sm text-slate-300">
                AHR999 {result?.latestQuote?.ahr999 === null || result?.latestQuote?.ahr999 === undefined
                  ? '—'
                  : result.latestQuote.ahr999.toFixed(6)}
              </span>
            </div>
            <p className="mt-2 text-xs text-slate-500">
              报价时间：{result?.latestQuote?.asOf || '—'} · {result?.latestQuote?.source || '等待刷新'}
            </p>
          </div>
          <div className="bg-slate-800 rounded-xl border border-slate-700 p-5">
            <p className="text-xs uppercase tracking-wider text-slate-400">输入价格计算 AHR999</p>
            <div className="mt-3 flex gap-2">
              <input
                value={customPrice}
                onChange={(event) => setCustomPrice(event.target.value)}
                inputMode="decimal"
                placeholder="例如 100000"
                aria-label="自定义比特币价格"
                className="min-w-0 flex-1 rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-slate-100 outline-none focus:border-sky-400"
              />
              <span className="flex items-center rounded-lg bg-slate-700 px-3 text-sm text-slate-300">USD</span>
            </div>
            {customCalculation.error ? (
              <p className="mt-2 text-xs text-amber-300">{customCalculation.error}</p>
            ) : customCalculation.value === null ? (
              <p className="mt-2 text-xs text-slate-500">输入价格后按最新 200 日均线计算</p>
            ) : (
              <p className="mt-2 text-sm text-sky-300">对应 AHR999：{customCalculation.value.toFixed(6)}</p>
            )}
          </div>
        </div>
        <div className="bg-slate-800 rounded-xl border border-slate-700 p-5">
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-xs text-slate-400">
              标记日期（UTC）
              <input
                type="date"
                value={markerDate}
                min={firstDate}
                max={latest?.date || ''}
                onChange={(event) => setMarkerDate(event.target.value)}
                disabled={loading || !result}
                className="rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-slate-100"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-slate-400">
              标记类型
              <select
                value={markerKind}
                onChange={(event) => setMarkerKind(event.target.value as BitcoinMarkerKind)}
                className="rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-slate-100"
              >
                <option value="high">当天最高价</option>
                <option value="low">当天最低价</option>
                <option value="custom">自定义价格</option>
              </select>
            </label>
            {markerKind === 'custom' && (
              <label className="flex flex-col gap-1 text-xs text-slate-400">
                自定义价格（USD）
                <input
                  value={markerCustomPrice}
                  onChange={(event) => setMarkerCustomPrice(event.target.value)}
                  inputMode="decimal"
                  placeholder="例如 50000"
                  className="w-36 rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-slate-100"
                />
              </label>
            )}
            <button
              onClick={() => void addMarker()}
              disabled={markerLoading || loading || !result}
              className="rounded-lg bg-violet-600 px-4 py-2 text-sm hover:bg-violet-500 disabled:opacity-50"
            >
              {markerLoading ? '加载 OHLC...' : '添加标记'}
            </button>
            <button
              onClick={() => setMarkers([])}
              disabled={markers.length === 0}
              className="rounded-lg bg-slate-600 px-4 py-2 text-sm hover:bg-slate-500 disabled:opacity-50"
            >
              清空标记
            </button>
          </div>
          {markerError && <p className="mt-3 text-xs text-amber-300">{markerError}</p>}
          {selectedDateMarkers.length > 0 && (
            <div className="mt-4 space-y-3">
              <div className="rounded-lg border border-slate-600/70 bg-slate-900/40 p-3">
                <div className="mb-2 flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-slate-300">{markerDate}（UTC）</span>
                  <button
                    onClick={() => removeMarkersByDate(markerDate)}
                    className="text-xs text-rose-300 hover:text-rose-200"
                    aria-label={`删除 ${markerDate} 的全部标记`}
                  >
                    删除当天标记
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {selectedDateMarkers.map((marker) => (
                    <div key={marker.id} className="flex items-center gap-2 rounded-lg bg-slate-700 px-3 py-2 text-xs">
                      <span className={marker.kind === 'high' ? 'text-rose-300' : marker.kind === 'low' ? 'text-emerald-300' : 'text-violet-300'}>
                        {marker.kind === 'high' ? '最高价' : marker.kind === 'low' ? '最低价' : '自定义价格'}
                      </span>
                      <span className="text-slate-300">${marker.price.toLocaleString('en-US', { maximumFractionDigits: 2 })}</span>
                      <span className="text-sky-300">AHR999 {marker.ahr999?.toFixed(6) ?? '暂无'}</span>
                      <button
                        onClick={() => removeMarker(marker.id)}
                        className="rounded px-1 text-rose-300 hover:bg-slate-600 hover:text-rose-200"
                        aria-label={`删除 ${markerDate} ${marker.kind} 标记`}
                      >
                        删除
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
        <Ahr999Chart
          data={result?.data ?? []}
          loading={loading}
          markers={markers}
          ohlcByDate={ohlcByDate}
          onDateSelect={handleDateSelect}
          focusRequest={focusRequest}
        />
        <p className="text-xs text-slate-500">
          AHR999 按 200 日均线与年龄拟合公式自行计算；参考线仅用于观察，不构成投资建议。
        </p>
      </main>
    </div>
  );
};

export default BitcoinPage;
