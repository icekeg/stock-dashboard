import React from 'react';
import {
  FilterCriteria,
  ProductCategory,
  ProductType,
  CATEGORY_LABELS,
  TYPE_LABELS,
} from '@shared/types';

interface FilterPanelProps {
  filters: FilterCriteria;
  onCategoriesChange: (categories: ProductCategory[]) => void;
  onTypesChange: (types: ProductType[]) => void;
  onStrikePriceChange: (min?: number, max?: number) => void;
  onCallPriceChange: (min?: number, max?: number) => void;
  onMaturityDateChange: (start?: string, end?: string) => void;
  onQuickMaturity: (months: number | null) => void;
  onReset: () => void;
}

/**
 * 筛选面板组件
 */
const FilterPanel: React.FC<FilterPanelProps> = ({
  filters,
  onCategoriesChange,
  onTypesChange,
  onStrikePriceChange,
  onCallPriceChange,
  onMaturityDateChange,
  onQuickMaturity,
  onReset,
}) => {
  const allCategories: ProductCategory[] = ['cbbc', 'warrant'];
  const allTypes: ProductType[] = ['bull', 'bear', 'call', 'put'];

  const showCallPrice = filters.categories.includes('cbbc');

  const toggleCategory = (cat: ProductCategory) => {
    const current = filters.categories;
    if (current.includes(cat)) {
      const next = current.filter(c => c !== cat);
      onCategoriesChange(next.length > 0 ? next : allCategories);
    } else {
      onCategoriesChange([...current, cat]);
    }
  };

  const toggleType = (type: ProductType) => {
    const current = filters.types;
    if (current.includes(type)) {
      const next = current.filter(t => t !== type);
      onTypesChange(next.length > 0 ? next : allTypes);
    } else {
      onTypesChange([...current, type]);
    }
  };

  return (
    <div className="bg-slate-800 rounded-xl shadow-sm border border-slate-700 p-5 mb-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-slate-200">筛选条件</h3>
        <button
          onClick={onReset}
          className="text-xs text-blue-400 hover:text-blue-300 px-3 py-1 rounded-md hover:bg-slate-700 transition-colors"
        >
          重置筛选
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        {/* 产品大类 */}
        <div>
          <label className="block text-xs text-slate-400 mb-2">产品大类</label>
          <div className="flex gap-2">
            {allCategories.map(cat => (
              <button
                key={cat}
                onClick={() => toggleCategory(cat)}
                className={`px-3 py-1.5 text-xs rounded-lg border transition-colors ${
                  filters.categories.includes(cat)
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-slate-700 text-slate-300 border-slate-600 hover:border-blue-500'
                }`}
              >
                {CATEGORY_LABELS[cat]}
              </button>
            ))}
          </div>
        </div>

        {/* 产品类型 */}
        <div>
          <label className="block text-xs text-slate-400 mb-2">产品类型</label>
          <div className="flex flex-wrap gap-2">
            {allTypes.map(type => (
              <button
                key={type}
                onClick={() => toggleType(type)}
                className={`px-3 py-1.5 text-xs rounded-lg border transition-colors ${
                  filters.types.includes(type)
                    ? type === 'bull' ? 'bg-red-600 text-white border-red-600'
                    : type === 'bear' ? 'bg-blue-600 text-white border-blue-600'
                    : type === 'call' ? 'bg-orange-600 text-white border-orange-600'
                    : 'bg-purple-600 text-white border-purple-600'
                    : 'bg-slate-700 text-slate-300 border-slate-600 hover:border-slate-500'
                }`}
              >
                {TYPE_LABELS[type]}
              </button>
            ))}
          </div>
        </div>

        {/* 行使价区间 */}
        <div>
          <label className="block text-xs text-gray-500 mb-2">行使价区间</label>
          <div className="flex gap-2 items-center">
            <input
              type="number"
              placeholder="最小"
              value={filters.strikePriceMin ?? ''}
              onChange={(e) => onStrikePriceChange(
                e.target.value ? Number(e.target.value) : undefined,
                filters.strikePriceMax
              )}
              className="w-24 px-2 py-1.5 text-xs border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
            />
            <span className="text-gray-400">-</span>
            <input
              type="number"
              placeholder="最大"
              value={filters.strikePriceMax ?? ''}
              onChange={(e) => onStrikePriceChange(
                filters.strikePriceMin,
                e.target.value ? Number(e.target.value) : undefined
              )}
              className="w-24 px-2 py-1.5 text-xs border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
            />
          </div>
        </div>

        {/* 收回价区间（仅 CBBC 时显示） */}
        {showCallPrice && (
          <div>
            <label className="block text-xs text-gray-500 mb-2">收回价区间</label>
            <div className="flex gap-2 items-center">
              <input
                type="number"
                placeholder="最小"
                value={filters.callPriceMin ?? ''}
                onChange={(e) => onCallPriceChange(
                  e.target.value ? Number(e.target.value) : undefined,
                  filters.callPriceMax
                )}
                className="w-24 px-2 py-1.5 text-xs border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
              />
              <span className="text-gray-400">-</span>
              <input
                type="number"
                placeholder="最大"
                value={filters.callPriceMax ?? ''}
                onChange={(e) => onCallPriceChange(
                  filters.callPriceMin,
                  e.target.value ? Number(e.target.value) : undefined
                )}
                className="w-24 px-2 py-1.5 text-xs border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
              />
            </div>
          </div>
        )}
      </div>

      {/* 到期日和快捷选项 */}
      <div className="mt-4 flex flex-wrap items-end gap-4">
        <div>
          <label className="block text-xs text-slate-400 mb-2">到期日区间</label>
          <div className="flex gap-2 items-center">
            <input
              type="date"
              value={filters.maturityDateStart ?? ''}
              onChange={(e) => onMaturityDateChange(e.target.value || undefined, filters.maturityDateEnd)}
              className="px-2 py-1.5 text-xs bg-slate-700 text-slate-200 border border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
            />
            <span className="text-slate-500">至</span>
            <input
              type="date"
              value={filters.maturityDateEnd ?? ''}
              onChange={(e) => onMaturityDateChange(filters.maturityDateStart, e.target.value || undefined)}
              className="px-2 py-1.5 text-xs bg-slate-700 text-slate-200 border border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
            />
          </div>
        </div>

        <div className="flex gap-2">
          {[
            { label: '1个月', value: 1 },
            { label: '3个月', value: 3 },
            { label: '6个月', value: 6 },
            { label: '全部', value: null },
          ].map(opt => (
            <button
              key={opt.label}
              onClick={() => onQuickMaturity(opt.value)}
              className="px-3 py-1.5 text-xs rounded-lg border border-slate-600 text-slate-300
                hover:bg-slate-700 hover:border-slate-500 transition-colors"
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default FilterPanel;
