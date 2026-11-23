import React, { useMemo, useRef, useEffect } from 'react';

export type DataMode = 'today' | 'history';

interface TimeSelectorProps {
  dataMode: DataMode;
  historyMonth: string;
  onModeChange: (mode: DataMode, month?: string) => void;
  disabled?: boolean;
}

/** 生成过去 12 个月的月份列表（从当前月往回推） */
function generateMonths(): { label: string; month: string; year: number }[] {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth(); // 0-based

  const months: { label: string; month: string; year: number }[] = [];

  for (let i = 0; i < 12; i++) {
    let m = currentMonth - i;
    let y = currentYear;
    if (m < 0) {
      m += 12;
      y -= 1;
    }
    const mm = String(m + 1).padStart(2, '0');
    const label = y < currentYear ? `${m + 1}月(${y})` : `${m + 1}月`;
    months.push({ label, month: `${y}-${mm}`, year: y });
  }

  return months;
}

/**
 * 时间选择器 — 今日 / 历史月份切换
 */
const TimeSelector: React.FC<TimeSelectorProps> = ({
  dataMode,
  historyMonth,
  onModeChange,
  disabled = false,
}) => {
  const months = useMemo(() => generateMonths(), []);
  const scrollRef = useRef<HTMLDivElement>(null);

  // 选中月份时自动滚动到可视区域
  useEffect(() => {
    if (dataMode === 'history' && scrollRef.current) {
      const active = scrollRef.current.querySelector('[data-active="true"]');
      if (active) {
        active.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      }
    }
  }, [dataMode, historyMonth]);

  const baseBtnClass =
    'px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap transition-all duration-150 flex-shrink-0';

  return (
    <div
      ref={scrollRef}
      className="flex items-center gap-1.5 overflow-x-auto scrollbar-thin scrollbar-thumb-slate-600 scrollbar-track-transparent"
      style={{ maxWidth: '480px' }}
    >
      {/* 今日按钮 */}
      <button
        className={`${baseBtnClass} ${
          dataMode === 'today'
            ? 'bg-blue-600 text-white shadow-sm'
            : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
        }`}
        onClick={() => onModeChange('today')}
      >
        今日
      </button>

      {/* 分隔线 */}
      <div className="w-px h-5 bg-slate-600 flex-shrink-0" />

      {/* 月份按钮 */}
      {months.map((m) => {
        const isActive = dataMode === 'history' && historyMonth === m.month;
        const isDisabled = disabled;

        return (
          <button
            key={`${m.year}-${m.month}`}
            data-active={isActive}
            disabled={isDisabled}
            className={`${baseBtnClass} ${
              isActive
                ? 'bg-blue-600 text-white shadow-sm'
                : isDisabled
                ? 'bg-slate-800 text-slate-600 cursor-not-allowed'
                : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
            }`}
            onClick={() => {
              if (!isDisabled) {
                onModeChange('history', m.month);
              }
            }}
          >
            {m.label}
          </button>
        );
      })}
    </div>
  );
};

export default TimeSelector;
