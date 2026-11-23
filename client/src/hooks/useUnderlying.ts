import { useState, useCallback } from 'react';

interface UseUnderlyingResult {
  /** 当前选中正股 */
  selectedUnderlying: string | null;
  /** 设置正股（用户搜索后确认） */
  setSelectedUnderlying: (code: string) => void;
  /** 清除选中正股 */
  clearUnderlying: () => void;
}

/**
 * 正股选择 Hook
 * 管理当前选中正股状态、URL 持久化
 * 不再在启动时获取所有正股列表，由用户主动输入
 */
export function useUnderlying(): UseUnderlyingResult {
  const [selectedUnderlying, setSelectedUnderlyingState] = useState<string | null>(() => {
    // 从 URL 恢复
    const params = new URLSearchParams(window.location.search);
    return params.get('underlying');
  });

  const setSelectedUnderlying = useCallback((code: string) => {
    const normalizedCode = code.trim().toUpperCase();
    setSelectedUnderlyingState(normalizedCode);
    updateURL(normalizedCode);
  }, []);

  const clearUnderlying = useCallback(() => {
    setSelectedUnderlyingState(null);
    const params = new URLSearchParams(window.location.search);
    params.delete('underlying');
    const newUrl = params.toString()
      ? `${window.location.pathname}?${params.toString()}`
      : window.location.pathname;
    window.history.replaceState(null, '', newUrl);
  }, []);

  return {
    selectedUnderlying,
    setSelectedUnderlying,
    clearUnderlying,
  };
}

function updateURL(underlying: string) {
  const params = new URLSearchParams(window.location.search);
  params.set('underlying', underlying);
  const newUrl = `${window.location.pathname}?${params.toString()}`;
  window.history.replaceState(null, '', newUrl);
}
