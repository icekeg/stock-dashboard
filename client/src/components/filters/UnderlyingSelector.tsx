import React, { useState, useCallback, useEffect } from 'react';

interface UnderlyingSelectorProps {
  selected: string | null;
  onSearch: (code: string) => void;
  onClear: () => void;
  loading: boolean;
  error: string | null;
}

/**
 * 正股搜索组件
 * 用户输入正股编号或名称后点击搜索，直接获取对应衍生品数据
 * 替代原来的"启动时加载全部正股列表 + 下拉选择"模式
 */
const UnderlyingSelector: React.FC<UnderlyingSelectorProps> = ({
  selected,
  onSearch,
  onClear,
  loading,
  error,
}) => {
  const [inputValue, setInputValue] = useState(selected || '');

  // 当 selected 外部改变时同步输入框
  useEffect(() => {
    if (selected) {
      setInputValue(selected);
    }
  }, [selected]);

  const handleSearch = useCallback(() => {
    const trimmed = inputValue.trim();
    if (!trimmed) return;
    onSearch(trimmed);
  }, [inputValue, onSearch]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSearch();
    }
  }, [handleSearch]);

  const handleClear = useCallback(() => {
    setInputValue('');
    onClear();
  }, [onClear]);

  return (
    <div className="flex items-center gap-2">
      <label className="text-sm font-medium text-slate-300">正股:</label>
      <div className="relative flex items-center">
        <input
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="输入正股编号，如 HSI、00700"
          disabled={loading}
          className="bg-slate-700 text-white border border-slate-600 rounded-lg px-3 py-1.5 text-sm
            focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none
            disabled:opacity-50 disabled:cursor-not-allowed min-w-[240px]
            placeholder:text-slate-400"
        />
        {inputValue && (
          <button
            onClick={handleClear}
            className="absolute right-[72px] text-gray-400 hover:text-white transition-colors p-1"
            title="清除"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
        <button
          onClick={handleSearch}
          disabled={loading || !inputValue.trim()}
          className="ml-2 flex items-center gap-1 px-3 py-1.5 text-sm bg-blue-600 hover:bg-blue-700
            rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
        >
          {loading ? (
            <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
          ) : (
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          )}
          查询
        </button>
      </div>
      {error && (
        <span className="text-xs text-red-400 bg-red-900/30 px-2 py-1 rounded">
          {error}
        </span>
      )}
    </div>
  );
};

export default UnderlyingSelector;
