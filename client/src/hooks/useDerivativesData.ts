import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { DerivativeProduct, FilterCriteria, AnalyticsResult } from '@shared/types';
import { fetchCBBCList, fetchWarrantList, fetchCBBCHistory, fetchWarrantHistory, fetchLoadingStatus, LoadingStatus } from '../services/api';
import { filterProducts } from '../utils/filter';
import {
  calcTypeRatios,
  calcWeightedRatios,
  calcExpiryDistribution,
  calcCallPriceDistribution,
  calcStrikePriceDistribution,
  calcListingDateDistribution,
  calcSummary,
} from '../utils/analytics';

/** 数据加载阶段 */
export type LoadingPhase =
  | 'idle'
  | 'fetching-cbbc'
  | 'fetching-warrant'
  | 'fetching-both'
  | 'analyzing'
  | 'done';

/** 加载进度信息 */
export interface LoadingProgress {
  /** 当前阶段 */
  phase: LoadingPhase;
  /** 用户可见的消息 */
  message: string;
  /** 后端 CBBC 加载详情 */
  cbbcStatus?: string;
  /** 后端 Warrant 加载详情 */
  warrantStatus?: string;
  /** 开始时间 */
  startedAt?: number;
  /** 已经过时间（秒） */
  elapsed?: number;
}

interface UseDerivativesDataResult {
  /** 全量数据（当前正股所有未回收产品） */
  allProducts: DerivativeProduct[];
  /** 筛选后数据 */
  filteredProducts: DerivativeProduct[];
  /** 分析结果 */
  analytics: AnalyticsResult | null;
  /** 加载状态 */
  loading: boolean;
  /** 加载进度 */
  loadingProgress: LoadingProgress;
  /** 错误信息 */
  error: string | null;
  /** 正股不存在的错误（特殊标记，用于 UI 区分提示） */
  underlyingNotFound: boolean;
  /** 是否为缓存数据 */
  stale: boolean;
  /** 数据时间 */
  dataTimestamp: string;
  /** 刷新数据 */
  refresh: () => void;
}

/** 后端状态到用户可读消息的映射 */
function statusToMessage(status: string, detail?: string): string {
  switch (status) {
    case 'idle': return '等待中';
    case 'checking-cache': return '检查缓存';
    case 'reading-local': return '读取本地数据';
    case 'parsing': return detail || '解析数据中';
    case 'downloading': return '从 HKEX 下载数据（可能需要 5-30 秒）';
    case 'done': return detail || '完成';
    case 'error': return detail || '加载失败';
    default: return '加载中';
  }
}

/**
 * 数据管理 Hook
 * 并行获取 CBBC 和窝轮数据，合并后应用筛选和计算分析
 * 支持分阶段加载进度显示
 */
export function useDerivativesData(
  underlying: string | null,
  filters: FilterCriteria,
  dataMode: 'today' | 'history' = 'today',
  historyMonth: string = ''
): UseDerivativesDataResult {
  const [allProducts, setAllProducts] = useState<DerivativeProduct[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingProgress, setLoadingProgress] = useState<LoadingProgress>({
    phase: 'idle',
    message: '',
  });
  const [error, setError] = useState<string | null>(null);
  const [underlyingNotFound, setUnderlyingNotFound] = useState(false);
  const [stale, setStale] = useState(false);
  const [dataTimestamp, setDataTimestamp] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  // 用于跟踪加载开始时间和轮询定时器
  const loadStartRef = useRef<number>(0);
  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // 清理轮询定时器
  const stopPolling = useCallback(() => {
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
    }
  }, []);

  // 开始轮询后端加载状态
  const startPolling = useCallback(() => {
    stopPolling();
    pollIntervalRef.current = setInterval(async () => {
      try {
        const status: LoadingStatus = await fetchLoadingStatus();
        const elapsed = Math.round((Date.now() - loadStartRef.current) / 1000);

        // 判断整体阶段
        const cbbcDone = status.cbbc === 'done' || status.cbbc === 'idle';
        const warrantDone = status.warrant === 'done' || status.warrant === 'idle';

        if (cbbcDone && warrantDone) {
          // 后端都完成了，前端正在等待响应
          setLoadingProgress(prev => ({
            ...prev,
            message: '数据就绪，正在传输...',
            cbbcStatus: `CBBC: ${statusToMessage(status.cbbc, status.cbbcDetail)}`,
            warrantStatus: `窝轮: ${statusToMessage(status.warrant, status.warrantDetail)}`,
            elapsed,
          }));
        } else {
          setLoadingProgress(prev => ({
            ...prev,
            cbbcStatus: `CBBC: ${statusToMessage(status.cbbc, status.cbbcDetail)}`,
            warrantStatus: `窝轮: ${statusToMessage(status.warrant, status.warrantDetail)}`,
            message: buildProgressMessage(status),
            elapsed,
          }));
        }
      } catch {
        // 轮询失败不影响主流程，只是进度信息缺失
      }
    }, 500); // 每 500ms 轮询一次
  }, [stopPolling]);

  // 获取数据
  useEffect(() => {
    if (!underlying) {
      setAllProducts([]);
      setError(null);
      setUnderlyingNotFound(false);
      setLoading(false);
      setLoadingProgress({ phase: 'idle', message: '' });
      return;
    }

    // history 模式需要有效月份
    if (dataMode === 'history' && !historyMonth) {
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);
    setUnderlyingNotFound(false);

    loadStartRef.current = Date.now();
    const modeLabel = dataMode === 'history' ? `历史数据（${historyMonth.replace('-', '年')}月）` : '当日数据';
    setLoadingProgress({
      phase: 'fetching-both',
      message: `正在获取 ${underlying} 的${modeLabel}...`,
      startedAt: Date.now(),
      elapsed: 0,
    });

    // 仅 today 模式启用后端状态轮询（history 模式无全局状态追踪）
    if (dataMode === 'today') {
      startPolling();
    }

    const loadData = async () => {
      try {
        let cbbcData: DerivativeProduct[];
        let warrantData: DerivativeProduct[];
        let isStale = false;
        let timestamp = new Date().toISOString();

        if (dataMode === 'history') {
          // 历史模式：并行获取 CBBC + Warrant 历史月度数据
          setLoadingProgress(prev => ({
            ...prev,
            phase: 'fetching-both',
            message: `正在加载历史数据（${historyMonth.replace('-', '年')}月）...`,
          }));

          const [cbbcResult, warrantResult] = await Promise.all([
            fetchCBBCHistory(historyMonth),
            fetchWarrantHistory(historyMonth),
          ]);

          if (cancelled) return;

          // 历史数据是全量的，需要按正股过滤
          const upperUnderlying = underlying.trim().toUpperCase();
          cbbcData = cbbcResult.data.filter(p => p.underlying.toUpperCase() === upperUnderlying);
          warrantData = warrantResult.data.filter(p => p.underlying.toUpperCase() === upperUnderlying);
          isStale = false;
          timestamp = cbbcResult.timestamp || timestamp;
        } else {
          // 今日模式：现有逻辑
          setLoadingProgress(prev => ({
            ...prev,
            phase: 'fetching-both',
            message: `正在并行获取 CBBC 和窝轮数据...`,
          }));

          const [cbbcResult, warrantResult] = await Promise.all([
            fetchCBBCList(underlying),
            fetchWarrantList(underlying),
          ]);

          if (cancelled) return;

          cbbcData = cbbcResult.data;
          warrantData = warrantResult.data;
          isStale = cbbcResult.stale || warrantResult.stale;
          timestamp = cbbcResult.timestamp || timestamp;
        }

        // 停止轮询
        stopPolling();

        // 分析阶段
        setLoadingProgress(prev => ({
          ...prev,
          phase: 'analyzing',
          message: '数据获取完成，正在分析...',
          elapsed: Math.round((Date.now() - loadStartRef.current) / 1000),
        }));

        const merged = [...cbbcData, ...warrantData];

        if (merged.length === 0) {
          setUnderlyingNotFound(true);
          setAllProducts([]);
          const hint = dataMode === 'history'
            ? `该月份未找到正股「${underlying}」的衍生品数据`
            : `未找到正股「${underlying}」的衍生品数据，请检查正股编号是否正确`;
          setError(hint);
        } else {
          setUnderlyingNotFound(false);
          setAllProducts(merged);
          setError(null);
        }

        setStale(isStale);
        setDataTimestamp(timestamp);

        setLoadingProgress({
          phase: 'done',
          message: `加载完成: ${merged.length} 条记录`,
          elapsed: Math.round((Date.now() - loadStartRef.current) / 1000),
        });
      } catch (err) {
        if (cancelled) return;
        stopPolling();

        const errMsg = (err as Error).message || '数据加载失败';
        const isTimeout = errMsg.includes('timeout') || errMsg.includes('超时') || errMsg.includes('504');
        setError(isTimeout
          ? '数据加载超时，后端可能正在从 HKEX 下载数据。请稍等片刻后点击"重试"。'
          : errMsg
        );
        setAllProducts([]);
        setLoadingProgress({
          phase: 'idle',
          message: '',
        });
      } finally {
        if (!cancelled) {
          setLoading(false);
          stopPolling();
        }
      }
    };

    loadData();
    return () => {
      cancelled = true;
      stopPolling();
    };
  }, [underlying, refreshKey, dataMode, historyMonth, startPolling, stopPolling]);

  // 应用筛选
  const filteredProducts = useMemo(() => {
    if (allProducts.length === 0) return [];
    return filterProducts(allProducts, filters, dataMode === 'history' ? null : undefined);
  }, [allProducts, filters]);

  // 计算分析指标
  const analytics = useMemo<AnalyticsResult | null>(() => {
    if (allProducts.length === 0 && !loading) {
      return null;
    }

    const typeRatios = calcTypeRatios(filteredProducts);
    const weightedRatios = calcWeightedRatios(filteredProducts, allProducts);
    const expiryDistribution = calcExpiryDistribution(filteredProducts);
    const callPriceDistribution = calcCallPriceDistribution(filteredProducts);
    const strikePriceDistribution = calcStrikePriceDistribution(filteredProducts);
    const listingDateDistribution = calcListingDateDistribution(filteredProducts);
    const summary = calcSummary(filteredProducts);

    return {
      typeRatios,
      weightedRatios,
      expiryDistribution,
      callPriceDistribution,
      strikePriceDistribution,
      listingDateDistribution,
      summary: {
        ...summary,
        dataTimestamp,
      },
    };
  }, [filteredProducts, allProducts, dataTimestamp, loading]);

  const refresh = useCallback(() => {
    setRefreshKey(k => k + 1);
  }, []);

  return {
    allProducts,
    filteredProducts,
    analytics,
    loading,
    loadingProgress,
    error,
    underlyingNotFound,
    stale,
    dataTimestamp,
    refresh,
  };
}

/** 构建用户可见的进度消息 */
function buildProgressMessage(status: LoadingStatus): string {
  const parts: string[] = [];

  if (status.cbbc === 'downloading') {
    parts.push('正在从 HKEX 下载 CBBC 数据');
  } else if (status.cbbc === 'parsing') {
    parts.push('正在解析 CBBC 数据');
  } else if (status.cbbc === 'reading-local') {
    parts.push('正在读取 CBBC 本地缓存');
  }

  if (status.warrant === 'downloading') {
    parts.push('正在从 HKEX 下载窝轮数据');
  } else if (status.warrant === 'parsing') {
    parts.push('正在解析窝轮数据');
  } else if (status.warrant === 'reading-local') {
    parts.push('正在读取窝轮本地缓存');
  }

  if (parts.length === 0) {
    return '正在加载数据...';
  }

  return parts.join('，') + '...';
}
