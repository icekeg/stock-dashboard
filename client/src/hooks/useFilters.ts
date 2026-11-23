import { useState, useCallback, useEffect } from 'react';
import {
  FilterCriteria,
  DEFAULT_FILTER,
  ProductCategory,
  ProductType,
} from '@shared/types';
import { serializeFilters, deserializeFilters } from '../utils/filter';
import { hongKongDateString } from '@shared/date';

/**
 * 筛选状态管理 Hook
 * 管理所有筛选条件，支持 URL 序列化/反序列化
 */
export function useFilters() {
  const [filters, setFilters] = useState<FilterCriteria>(() => {
    // 从 URL 恢复筛选条件
    const params = new URLSearchParams(window.location.search);
    const restored = deserializeFilters(params);
    return { ...DEFAULT_FILTER, ...restored };
  });

  // 筛选条件变更时同步到 URL
  useEffect(() => {
    const params = serializeFilters(filters);
    // 保留 underlying 参数
    const currentParams = new URLSearchParams(window.location.search);
    const underlying = currentParams.get('underlying');
    if (underlying) params.set('underlying', underlying);

    const newUrl = `${window.location.pathname}${params.toString() ? '?' + params.toString() : ''}`;
    window.history.replaceState(null, '', newUrl);
  }, [filters]);

  const setCategories = useCallback((categories: ProductCategory[]) => {
    setFilters(prev => ({ ...prev, categories }));
  }, []);

  const setTypes = useCallback((types: ProductType[]) => {
    setFilters(prev => ({ ...prev, types }));
  }, []);

  const setStrikePriceRange = useCallback((min?: number, max?: number) => {
    setFilters(prev => ({ ...prev, strikePriceMin: min, strikePriceMax: max }));
  }, []);

  const setCallPriceRange = useCallback((min?: number, max?: number) => {
    setFilters(prev => ({ ...prev, callPriceMin: min, callPriceMax: max }));
  }, []);

  const setMaturityDateRange = useCallback((start?: string, end?: string) => {
    setFilters(prev => ({ ...prev, maturityDateStart: start, maturityDateEnd: end }));
  }, []);

  const resetFilters = useCallback(() => {
    setFilters({ ...DEFAULT_FILTER });
  }, []);

  /** 设置快捷时间范围（N 个月） */
  const setQuickMaturity = useCallback((months: number | null) => {
    if (months === null) {
      setFilters(prev => ({ ...prev, maturityDateStart: undefined, maturityDateEnd: undefined }));
    } else {
      const today = new Date(`${hongKongDateString()}T00:00:00+08:00`);
      const end = new Date(today);
      end.setMonth(end.getMonth() + months);
      setFilters(prev => ({
        ...prev,
        maturityDateStart: hongKongDateString(today),
        maturityDateEnd: hongKongDateString(end),
      }));
    }
  }, []);

  return {
    filters,
    setFilters,
    setCategories,
    setTypes,
    setStrikePriceRange,
    setCallPriceRange,
    setMaturityDateRange,
    setQuickMaturity,
    resetFilters,
  };
}
