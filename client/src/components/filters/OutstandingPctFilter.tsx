import React from 'react';

interface OutstandingPctFilterProps {
  min: number;
  max: number;
  onRangeChange: (min: number, max: number) => void;
}

/**
 * 街货率(O/S%)区间过滤控件
 * 控制分布图表统计样本的街货率范围
 */
const OutstandingPctFilter: React.FC<OutstandingPctFilterProps> = ({ min, max, onRangeChange }) => {
  const handleMinChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Math.max(0, Math.min(100, Number(e.target.value) || 0));
    onRangeChange(Math.min(val, max), max);
  };

  const handleMaxChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Math.max(0, Math.min(100, Number(e.target.value) || 0));
    onRangeChange(min, Math.max(val, min));
  };

  return (
    <div className="flex items-center gap-2 text-xs text-slate-300">
      <span className="text-slate-400 font-medium">街货率</span>
      <input
        type="number"
        min={0}
        max={100}
        step={1}
        value={min}
        onChange={handleMinChange}
        className="w-14 px-2 py-1 text-center bg-slate-700 text-slate-200 border border-slate-600 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
      />
      <span className="text-slate-500">%</span>
      <span className="text-slate-500">至</span>
      <input
        type="number"
        min={0}
        max={100}
        step={1}
        value={max}
        onChange={handleMaxChange}
        className="w-14 px-2 py-1 text-center bg-slate-700 text-slate-200 border border-slate-600 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
      />
      <span className="text-slate-500">%</span>
    </div>
  );
};

export default OutstandingPctFilter;
