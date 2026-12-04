import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { DerivativeProduct } from '@shared/types';
import { useUnderlying } from '../hooks/useUnderlying';
import { useFilters } from '../hooks/useFilters';
import { useDerivativesData } from '../hooks/useDerivativesData';
import { forceDownload, fetchSnapshot, fetchUnderlyingPriceAtDates, syncHistoricalExpiryWarrants, UnderlyingPricePoint } from '../services/api';
import UnderlyingSelector from '../components/filters/UnderlyingSelector';
import TimeSelector, { DataMode } from '../components/filters/TimeSelector';
import OutstandingPctFilter from '../components/filters/OutstandingPctFilter';
import SummaryCards from '../components/cards/SummaryCards';
import FilterPanel from '../components/filters/FilterPanel';
import PieChart from '../components/charts/PieChart';
import ExpiryDistribution from '../components/charts/ExpiryDistribution';
import ExpiryComparisonChart from '../components/charts/ExpiryComparisonChart';
import ListingDistribution from '../components/charts/ListingDistribution';
import CollapsibleChart from '../components/charts/CollapsibleChart';
import CallPriceDistribution from '../components/charts/CallPriceDistribution';
import StrikePriceDistribution from '../components/charts/StrikePriceDistribution';
import SnapshotComparisonPanel from '../components/comparison/SnapshotComparisonPanel';
import {
  calcExpiryDistribution,
  calcCallPriceDistribution,
  calcStrikePriceDistribution,
  calcListingDateDistribution,
  getLatestUnderlyingPrice,
} from '../utils/analytics';
import { filterProducts } from '../utils/filter';

/**
 * 港股衍生品分析看板 — 主应用组件
 *
 * 布局（从上到下）：
 * 1. 顶部标题栏（含正股搜索框、刷新按钮）
 * 2. 汇总指标卡片行
 * 3. 筛选面板
 * 4. 图表区域（5 个图表）
 *
 * 交互流程：用户输入正股编号 → 点击查询/回车 → 获取对应衍生品数据
 * 若正股不存在则提示用户输入正确信息
 */
interface HongKongPageProps {
  onOpenBitcoin: () => void;
}

const HongKongPage: React.FC<HongKongPageProps> = ({ onOpenBitcoin }) => {
  // 正股选择
  const {
    selectedUnderlying,
    setSelectedUnderlying,
    clearUnderlying,
  } = useUnderlying();

  // 筛选条件
  const {
    filters,
    setCategories,
    setTypes,
    setStrikePriceRange,
    setCallPriceRange,
    setMaturityDateRange,
    setQuickMaturity,
    resetFilters,
  } = useFilters();

  // 时间模式
  const [dataMode, setDataMode] = useState<DataMode>('today');
  const [historyMonth, setHistoryMonth] = useState('');
  const handleModeChange = useCallback((mode: DataMode, month?: string) => {
    setDataMode(mode);
    if (mode === 'history' && month) {
      setHistoryMonth(month);
    }
  }, []);

  // 强制下载状态
  const [downloading, setDownloading] = useState(false);
  const [downloadMsg, setDownloadMsg] = useState('');

  // 快照对比面板状态
  const [showComparison, setShowComparison] = useState(false);
  const [expirySourceDate, setExpirySourceDate] = useState('live');
  const [expiryHistoryProducts, setExpiryHistoryProducts] = useState<DerivativeProduct[] | null>(null);
  const [expiryHistoryLoading, setExpiryHistoryLoading] = useState(false);
  const [expiryHistoryError, setExpiryHistoryError] = useState('');
  const [expiryUnderlyingPrices, setExpiryUnderlyingPrices] = useState<UnderlyingPricePoint[]>([]);
  const [historicalExpiryRefreshKey, setHistoricalExpiryRefreshKey] = useState(0);
  const [historicalExpirySyncing, setHistoricalExpirySyncing] = useState(false);
  const [historicalExpiryMessage, setHistoricalExpiryMessage] = useState('');

  // 数据与分析
  const {
    analytics,
    allProducts,
    filteredProducts,
    loading: dataLoading,
    loadingProgress,
    error,
    underlyingNotFound,
    stale,
    refresh,
  } = useDerivativesData(selectedUnderlying, filters, dataMode, historyMonth);

  // 强制下载处理
  const handleForceDownload = useCallback(async () => {
    setDownloading(true);
    setDownloadMsg('');
    try {
      const result = await forceDownload();
      if (result.downloaded) {
        refresh();
      } else {
        setDownloadMsg(result.message);
        setTimeout(() => setDownloadMsg(''), 3000);
      }
    } catch (err) {
      setDownloadMsg('下载失败: ' + (err as Error).message);
      setTimeout(() => setDownloadMsg(''), 5000);
    } finally {
      setDownloading(false);
    }
  }, [refresh]);

  // 街货率过滤（仅作用于分布图表）
  const [osPctMin, setOsPctMin] = useState(0);
  const [osPctMax, setOsPctMax] = useState(100);
  const handleOsPctChange = useCallback((min: number, max: number) => {
    setOsPctMin(min);
    setOsPctMax(max);
  }, []);

  // 街货率二次过滤：生成仅传给分布图表的产品列表
  const chartProducts = useMemo(() => {
    if (osPctMin === 0 && osPctMax === 100) return filteredProducts;
    return filteredProducts.filter(p => p.outstandingPct >= osPctMin && p.outstandingPct <= osPctMax);
  }, [filteredProducts, osPctMin, osPctMax]);
  const latestUnderlyingPrice = useMemo(() => getLatestUnderlyingPrice(allProducts), [allProducts]);

  // 分布图表的 analytics（街货率过滤后重算分布统计）
  const chartAnalytics = useMemo(() => {
    if (!analytics) return analytics;
    if (osPctMin === 0 && osPctMax === 100) return analytics;
    return {
      ...analytics,
      expiryDistribution: calcExpiryDistribution(chartProducts),
      callPriceDistribution: calcCallPriceDistribution(chartProducts),
      strikePriceDistribution: calcStrikePriceDistribution(chartProducts),
      listingDateDistribution: calcListingDateDistribution(chartProducts),
    };
  }, [analytics, chartProducts, osPctMin, osPctMax]);

  const expiryChartProducts = useMemo(() => {
    if (!expiryHistoryProducts) return chartProducts;
    const filtered = filterProducts(expiryHistoryProducts, filters, null);
    if (osPctMin === 0 && osPctMax === 100) return filtered;
    return filtered.filter(p => p.outstandingPct >= osPctMin && p.outstandingPct <= osPctMax);
  }, [expiryHistoryProducts, chartProducts, filters, osPctMin, osPctMax]);

  const expiryChartData = useMemo(() => calcExpiryDistribution(expiryChartProducts), [expiryChartProducts]);

  const handleExpirySourceDateChange = useCallback(async (date: string) => {
    if (!selectedUnderlying || date === expirySourceDate) return;
    setExpiryHistoryError('');
    if (date === 'live') {
      setExpirySourceDate('live');
      setExpiryHistoryProducts(null);
      return;
    }
    setExpiryHistoryLoading(true);
    try {
      const result = await fetchSnapshot(date);
      const upper = selectedUnderlying.trim().toUpperCase();
      const scoped = result.data.filter(product => product.underlying.toUpperCase() === upper);
      if (scoped.length === 0) throw new Error(`日期 ${date} 没有该正股数据`);
      setExpiryHistoryProducts(scoped);
      setExpirySourceDate(date);
    } catch (error) {
      setExpiryHistoryError((error as Error).message || '历史数据加载失败');
    } finally {
      setExpiryHistoryLoading(false);
    }
  }, [selectedUnderlying, expirySourceDate]);

  useEffect(() => {
    setExpirySourceDate('live');
    setExpiryHistoryProducts(null);
    setExpiryHistoryError('');
  }, [selectedUnderlying]);

  const handleSyncHistoricalExpiry = useCallback(async () => {
    if (!selectedUnderlying || historicalExpirySyncing) return;
    setHistoricalExpirySyncing(true);
    setHistoricalExpiryMessage('');
    try {
      const result = await syncHistoricalExpiryWarrants(selectedUnderlying);
      setHistoricalExpiryRefreshKey(key => key + 1);
      setHistoricalExpiryMessage(`新增 ${result.recorded} 天，更新 ${result.updated} 天，跳过 ${result.skipped} 个缓存文件`);
    } catch (error) {
      setHistoricalExpiryMessage(`整理失败：${(error as Error).message || '请求失败'}`);
    } finally {
      setHistoricalExpirySyncing(false);
    }
  }, [selectedUnderlying, historicalExpirySyncing]);

  useEffect(() => {
    let cancelled = false;
    const dates = expiryChartData.map(item => item.date).filter(date => /^\d{4}-\d{2}-\d{2}$/.test(date));
    if (!selectedUnderlying || dates.length === 0) {
      setExpiryUnderlyingPrices([]);
      return () => { cancelled = true; };
    }
    fetchUnderlyingPriceAtDates(selectedUnderlying, dates)
      .then(result => { if (!cancelled) setExpiryUnderlyingPrices(result.data); })
      .catch(() => { if (!cancelled) setExpiryUnderlyingPrices([]); });
    return () => { cancelled = true; };
  }, [selectedUnderlying, expiryChartData]);

  // 判断是否禁用了 CBBC（仅选了窝轮）
  const cbbcDisabled = !filters.categories.includes('cbbc');

  // 是否已选中正股（有数据可展示）
  const hasData = selectedUnderlying && !underlyingNotFound && !error;

  return (
    <div className="min-h-screen bg-slate-900">
      {/* 顶部标题栏 */}
      <header className="bg-slate-800 text-white shadow-lg border-b border-slate-700">
        <div className="max-w-[1440px] mx-auto px-6 py-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-6">
              <h1 className="text-lg font-bold tracking-wide">港股衍生品分析看板</h1>
              <button
                onClick={onOpenBitcoin}
                className="px-3 py-1.5 text-sm bg-slate-600 hover:bg-slate-500 rounded-lg"
              >
                比特币 AHR999
              </button>
              <UnderlyingSelector
                selected={selectedUnderlying}
                onSearch={setSelectedUnderlying}
                onClear={clearUnderlying}
                loading={dataLoading}
                error={underlyingNotFound ? error : null}
              />
            </div>

            <div className="flex items-center gap-3">
              {dataMode === 'history' && historyMonth && (
                <span className="text-xs text-blue-300 bg-blue-900/40 px-2 py-1 rounded">
                  历史数据 · {historyMonth.replace('-', '年')}月
                </span>
              )}
              {stale && (
                <span className="text-xs text-yellow-300 bg-yellow-900/40 px-2 py-1 rounded">
                  ⚠ 使用缓存数据
                </span>
              )}
              {/* 强制下载按钮 — 无需选中正股 */}
              <button
                onClick={handleForceDownload}
                disabled={downloading}
                className="flex items-center gap-1 px-3 py-1.5 text-sm bg-green-600 hover:bg-green-700
                  rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {downloading ? (
                  <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <circle className="opacity-25" cx="12" cy="12" r="10" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                ) : (
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                  </svg>
                )}
                {downloading ? '下载中...' : '强制下载'}
              </button>
              {downloadMsg && (
                <span className="text-xs text-green-300 bg-green-900/40 px-2 py-1 rounded">
                  {downloadMsg}
                </span>
              )}
              {/* 快照对比按钮 */}
              <button
                onClick={() => setShowComparison(prev => !prev)}
                className={`flex items-center gap-1 px-3 py-1.5 text-sm rounded-lg transition-colors ${
                  showComparison
                    ? 'bg-purple-600 text-white'
                    : 'bg-slate-600 hover:bg-slate-500 text-slate-200'
                }`}
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
                快照对比
              </button>
            {selectedUnderlying && (
              <button
                onClick={refresh}
                disabled={dataLoading}
                className="flex items-center gap-1 px-3 py-1.5 text-sm bg-blue-600 hover:bg-blue-700
                  rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <svg
                  className={`w-4 h-4 ${dataLoading ? 'animate-spin' : ''}`}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                  />
                </svg>
                刷新数据
              </button>
            )}
          </div>
          </div>

          {/* 时间选择器行 */}
          <TimeSelector
            dataMode={dataMode}
            historyMonth={historyMonth}
            onModeChange={handleModeChange}
            disabled={!selectedUnderlying}
          />
        </div>
      </header>

      {/* 主内容区域 */}
      <main className="max-w-[1440px] mx-auto px-6 py-6">
        {/* 未选正股时的引导提示 */}
        {!selectedUnderlying && (
          <div className="flex flex-col items-center justify-center py-32 text-slate-500">
            <svg className="w-16 h-16 mb-4 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <p className="text-lg font-medium text-slate-400">请输入正股编号开始查询</p>
            <p className="text-sm mt-2 text-slate-500">例如：HSI（恒生指数）、00700（腾讯）、09988（阿里巴巴）</p>
          </div>
        )}

        {/* 正股不存在的错误提示 */}
        {underlyingNotFound && (
          <div className="bg-amber-900/30 border border-amber-700/50 rounded-xl p-4 mb-6 flex items-center gap-3">
            <span className="text-amber-400 text-lg">⚠</span>
            <div>
              <p className="text-sm font-medium text-amber-300">未找到相关衍生品</p>
              <p className="text-xs text-amber-400/80">{error}</p>
            </div>
          </div>
        )}

        {/* 非正股不存在的其他错误（网络错误等） */}
        {error && !underlyingNotFound && selectedUnderlying && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-6 flex items-center gap-3">
            <span className="text-red-500 text-lg">⚠</span>
            <div>
              <p className="text-sm font-medium text-red-700">数据加载失败</p>
              <p className="text-xs text-red-500">{error}</p>
            </div>
            <button
              onClick={refresh}
              className="ml-auto text-sm text-red-600 hover:text-red-800 px-3 py-1 rounded-md hover:bg-red-100"
            >
              重试
            </button>
          </div>
        )}

        {/* 以下内容只在有选中正股且有数据时显示 */}
        {hasData && (
          <>
            {/* 汇总指标卡片 */}
            <SummaryCards
              activeCbbcCount={analytics?.summary.activeCbbcCount ?? 0}
              activeWarrantCount={analytics?.summary.activeWarrantCount ?? 0}
              cbbcTotalValue={analytics?.summary.cbbcTotalValue ?? 0}
              warrantTotalValue={analytics?.summary.warrantTotalValue ?? 0}
              cbbcIssueTotalValue={analytics?.summary.cbbcIssueTotalValue ?? 0}
              warrantIssueTotalValue={analytics?.summary.warrantIssueTotalValue ?? 0}
              cbbcStreetValuePct={analytics?.summary.cbbcStreetValuePct ?? 0}
              warrantStreetValuePct={analytics?.summary.warrantStreetValuePct ?? 0}
              cbbcIssueTotalQty={analytics?.summary.cbbcIssueTotalQty ?? 0}
              warrantIssueTotalQty={analytics?.summary.warrantIssueTotalQty ?? 0}
              cbbcStreetTotalQty={analytics?.summary.cbbcStreetTotalQty ?? 0}
              warrantStreetTotalQty={analytics?.summary.warrantStreetTotalQty ?? 0}
              cbbcStreetQtyPct={analytics?.summary.cbbcStreetQtyPct ?? 0}
              warrantStreetQtyPct={analytics?.summary.warrantStreetQtyPct ?? 0}
              dataTimestamp={analytics?.summary.dataTimestamp ?? ''}
              loading={dataLoading}
            />

            {/* 筛选面板 */}
            <FilterPanel
              filters={filters}
              onCategoriesChange={setCategories}
              onTypesChange={setTypes}
              onStrikePriceChange={setStrikePriceRange}
              onCallPriceChange={setCallPriceRange}
              onMaturityDateChange={setMaturityDateRange}
              onQuickMaturity={setQuickMaturity}
              onReset={resetFilters}
            />

            {/* 图表区域 */}
            <div className="space-y-6">
              {/* 第一行：占比饼图 */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <PieChart
                  title="产品数量占比"
                  data={analytics?.typeRatios ?? []}
                  loading={dataLoading}
                />
                <PieChart
                  title="街货量加权占比"
                  data={analytics?.weightedRatios ?? []}
                  weighted
                  loading={dataLoading}
                />
              </div>

              {/* 第二行：到期分布曲线 */}
              <div className="flex items-center justify-end mb-2">
                <OutstandingPctFilter min={osPctMin} max={osPctMax} onRangeChange={handleOsPctChange} />
              </div>
              <ExpiryDistribution
                data={expiryChartData}
                products={expiryChartProducts}
                loading={dataLoading || expiryHistoryLoading}
                underlying={selectedUnderlying}
                selectedDate={expirySourceDate}
                onDateChange={handleExpirySourceDateChange}
                historyError={expiryHistoryError}
                underlyingPrices={expiryUnderlyingPrices}
                historicalRefreshKey={historicalExpiryRefreshKey}
                onSyncHistoricalExpiry={handleSyncHistoricalExpiry}
                historicalSyncing={historicalExpirySyncing}
                historicalSyncMessage={historicalExpiryMessage}
              />
              <div className="flex flex-col gap-3">
                <CollapsibleChart title="牛证-沽证对照表" storageKey="expiry-comparison-bull-put">
                  <ExpiryComparisonChart
                    title="牛证-沽证对照表"
                    warrantType="put"
                    cbbcType="bull"
                    products={chartProducts}
                    underlyingPrice={latestUnderlyingPrice}
                    loading={dataLoading}
                    underlying={selectedUnderlying}
                    storageKey="expiry-comparison-bull-put"
                  />
                </CollapsibleChart>
                <CollapsibleChart title="熊证-购证对照表" storageKey="expiry-comparison-bear-call">
                  <ExpiryComparisonChart
                    title="熊证-购证对照表"
                    warrantType="call"
                    cbbcType="bear"
                    products={chartProducts}
                    underlyingPrice={latestUnderlyingPrice}
                    loading={dataLoading}
                    underlying={selectedUnderlying}
                    storageKey="expiry-comparison-bear-call"
                  />
                </CollapsibleChart>
              </div>

              {/* 第三行：发行统计 */}
              <ListingDistribution
                data={chartAnalytics?.listingDateDistribution ?? []}
                products={chartProducts}
                loading={dataLoading}
                underlying={selectedUnderlying}
                osPctMin={osPctMin}
                osPctMax={osPctMax}
              />

              {/* 第四行：回收价分布 + 行权价分布 */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <CollapsibleChart title="回收价分布(CBBC)" storageKey="callprice">
                  <CallPriceDistribution
                    data={chartAnalytics?.callPriceDistribution ?? []}
                    cbbcDisabled={cbbcDisabled}
                    products={chartProducts}
                    underlying={selectedUnderlying}
                    osPctMin={osPctMin}
                    osPctMax={osPctMax}
                    loading={dataLoading}
                  />
                </CollapsibleChart>
                <CollapsibleChart title="行权价分布" storageKey="strikeprice">
                  <StrikePriceDistribution
                    data={chartAnalytics?.strikePriceDistribution ?? []}
                    products={chartProducts}
                    underlying={selectedUnderlying}
                    osPctMin={osPctMin}
                    osPctMax={osPctMax}
                    loading={dataLoading}
                  />
                </CollapsibleChart>
              </div>
            </div>
          </>
        )}

        {/* 快照对比面板 */}
        {showComparison && (
          <SnapshotComparisonPanel underlying={selectedUnderlying} />
        )}

        {/* 加载中状态 — 显示详细进度 */}
        {dataLoading && selectedUnderlying && (
          <div className="flex flex-col items-center justify-center py-16">
            {/* 旋转动画 */}
            <svg className="w-10 h-10 animate-spin text-blue-400 mb-4" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>

            {/* 主消息 */}
            <p className="text-slate-300 font-medium mb-3">
              {loadingProgress.message || `正在获取 ${selectedUnderlying} 的衍生品数据...`}
            </p>

            {/* 详细进度 — 后端状态 */}
            {(loadingProgress.cbbcStatus || loadingProgress.warrantStatus) && (
              <div className="bg-slate-800 rounded-lg border border-slate-700 px-4 py-3 space-y-1.5 min-w-[300px]">
                {loadingProgress.cbbcStatus && (
                  <div className="flex items-center gap-2 text-sm">
                    <StatusDot status={loadingProgress.cbbcStatus} />
                    <span className="text-slate-400">{loadingProgress.cbbcStatus}</span>
                  </div>
                )}
                {loadingProgress.warrantStatus && (
                  <div className="flex items-center gap-2 text-sm">
                    <StatusDot status={loadingProgress.warrantStatus} />
                    <span className="text-slate-400">{loadingProgress.warrantStatus}</span>
                  </div>
                )}
              </div>
            )}

            {/* 已用时间 */}
            {loadingProgress.elapsed !== undefined && loadingProgress.elapsed > 0 && (
              <p className="text-xs text-slate-500 mt-2">
                已用时 {loadingProgress.elapsed} 秒
                {loadingProgress.elapsed > 5 && (
                  <span className="ml-1">— 首次加载可能需要更长时间</span>
                )}
              </p>
            )}
          </div>
        )}

        {/* 底部信息 */}
        <footer className="mt-8 pb-6 text-center text-xs text-gray-400">
          <p>数据来源：港交所（HKEX）公开 CSV 数据 · 交易日盘后更新</p>
          <p className="mt-1">本工具仅供参考，不构成投资建议</p>
        </footer>
      </main>
    </div>
  );
};

/**
 * 进度状态指示点 — 根据状态文本显示不同颜色
 */
const StatusDot: React.FC<{ status: string }> = ({ status }) => {
  let color = 'bg-gray-300';
  let animate = false;

  if (status.includes('完成')) {
    color = 'bg-green-500';
  } else if (status.includes('下载') || status.includes('HKEX')) {
    color = 'bg-yellow-500';
    animate = true;
  } else if (status.includes('解析') || status.includes('读取')) {
    color = 'bg-blue-500';
    animate = true;
  } else if (status.includes('失败') || status.includes('错误')) {
    color = 'bg-red-500';
  } else if (status.includes('等待') || status.includes('检查')) {
    color = 'bg-gray-400';
    animate = true;
  }

  return (
    <span className={`inline-block w-2 h-2 rounded-full ${color} ${animate ? 'animate-pulse' : ''}`} />
  );
};

export default HongKongPage;

