import React, { useEffect, useState } from 'react';
import { readCollapsedState, writeCollapsedState } from './collapseState';

interface CollapsibleChartProps {
  title: string;
  children: React.ReactNode;
  defaultCollapsed?: boolean;
  storageKey?: string;
  headerActions?: React.ReactNode;
}

/**
 * 通用可折叠图表容器
 * - collapsed=false: 显示标题栏 + children（完整图表）
 * - collapsed=true: 仅显示一条横线（标题 + 展开按钮，高度 ~40px）
 */
const CollapsibleChart: React.FC<CollapsibleChartProps> = ({
  title,
  children,
  defaultCollapsed = false,
  storageKey,
  headerActions,
}) => {
  const [collapsed, setCollapsed] = useState(() => {
    return readCollapsedState(storageKey, defaultCollapsed);
  });

  useEffect(() => {
    writeCollapsedState(storageKey, collapsed);
  }, [collapsed, storageKey]);

  return (
    <div className="w-full">
      {/* 标题栏：始终可见 */}
      <div
        className={`flex items-center justify-between px-4 py-2 bg-slate-800 border border-slate-700 cursor-pointer select-none ${
          collapsed ? 'rounded-lg' : 'rounded-t-lg border-b-0'
        }`}
        onClick={() => setCollapsed(prev => !prev)}
      >
        <span className="text-sm font-medium text-slate-300">{title}</span>
        <div className="flex items-center gap-2" onClick={e => e.stopPropagation()}>
          {headerActions}
          <button
            type="button"
            className="flex items-center justify-center w-6 h-6 rounded hover:bg-slate-600 transition-colors text-slate-400 hover:text-slate-200"
            onClick={() => setCollapsed(prev => !prev)}
            title={collapsed ? '展开' : '最小化'}
          >
            {collapsed ? (
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="6 9 12 15 18 9" />
              </svg>
            ) : (
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* 内容区：collapsed 时不渲染 DOM */}
      {!collapsed && (
        <div className="rounded-b-lg overflow-hidden">
          {children}
        </div>
      )}
    </div>
  );
};

export default CollapsibleChart;
