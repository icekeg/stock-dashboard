import React, { useState, useEffect, useCallback } from 'react';
import { DerivativeProduct, ProductType } from '@shared/types';
import { fetchCacheDates, fetchSnapshot } from '../../services/api';

interface ComparisonResult {
  disappeared: DerivativeProduct[];
  newIssued: DerivativeProduct[];
}

interface TypeSummary {
  type: string;
  label: string;
  disappearedCount: number;
  disappearedStreetQty: number;
  newIssuedCount: number;
  newIssuedQty: number;
}

function formatQty(value: number): string {
  if (value >= 1e8) return `${(value / 1e8).toFixed(2)}亿`;
  if (value >= 1e4) return `${(value / 1e4).toFixed(0)}万`;
  return Math.round(value).toLocaleString('zh-CN');
}

function computeComparison(snapshotA: DerivativeProduct[], snapshotB: DerivativeProduct[]): ComparisonResult {
  const codesB = new Set(snapshotB.map(p => p.code));
  const codesA = new Set(snapshotA.map(p => p.code));

  const disappeared = snapshotA.filter(p => !codesB.has(p.code));
  const newIssued = snapshotB.filter(p => !codesA.has(p.code));

  return { disappeared, newIssued };
}

function computeSummary(result: ComparisonResult): TypeSummary[] {
  const types: { type: ProductType; label: string }[] = [
    { type: 'bull', label: '牛证' },
    { type: 'bear', label: '熊证' },
    { type: 'call', label: '认购证' },
    { type: 'put', label: '认沽证' },
  ];

  return types.map(({ type, label }) => {
    const disProducts = result.disappeared.filter(p => p.type === type);
    const newProducts = result.newIssued.filter(p => p.type === type);

    const disappearedStreetQty = disProducts.reduce((sum, p) => {
      const ratio = p.entitlementRatio > 0 ? p.entitlementRatio : 1;
      return sum + p.outstandingQty / ratio;
    }, 0);

    const newIssuedQty = newProducts.reduce((sum, p) => {
      const ratio = p.entitlementRatio > 0 ? p.entitlementRatio : 1;
      return sum + (p.issueSize || 0) / ratio;
    }, 0);

    return {
      type,
      label,
      disappearedCount: disProducts.length,
      disappearedStreetQty,
      newIssuedCount: newProducts.length,
      newIssuedQty,
    };
  });
}

/** 可折叠产品列表区块 */
const CollapsibleSection: React.FC<{ title: string; count: number; children: React.ReactNode }> = ({ title, count, children }) => {
  const [open, setOpen] = useState(true);
  return (
    <div className="border border-slate-700 rounded-lg overflow-hidden">
      <button
        className="w-full flex items-center justify-between px-4 py-2 bg-slate-750 hover:bg-slate-700 transition-colors"
        onClick={() => setOpen(!open)}
      >
        <span className="text-sm font-medium text-slate-300">{title} ({count})</span>
        <span className="text-slate-400 text-xs">{open ? '▲' : '▼'}</span>
      </button>
      {open && <div className="p-3">{children}</div>}
    </div>
  );
};

/** CBBC 产品表格 */
const CBBCTable: React.FC<{ products: DerivativeProduct[]; mode: 'disappeared' | 'new' }> = ({ products, mode }) => (
  <div className="overflow-x-auto">
    <table className="w-full text-xs text-slate-300">
      <thead>
        <tr className="border-b border-slate-700 text-slate-400">
          <th className="px-2 py-1 text-left">代码</th>
          <th className="px-2 py-1 text-left">类型</th>
          <th className="px-2 py-1 text-right">行权价</th>
          <th className="px-2 py-1 text-right">回收价</th>
          <th className="px-2 py-1 text-left">到期日</th>
          <th className="px-2 py-1 text-right">{mode === 'disappeared' ? '街货正股数' : '发行正股数'}</th>
        </tr>
      </thead>
      <tbody>
        {products.map(p => {
          const ratio = p.entitlementRatio > 0 ? p.entitlementRatio : 1;
          const qty = mode === 'disappeared' ? p.outstandingQty / ratio : (p.issueSize || 0) / ratio;
          return (
            <tr key={p.code} className="border-b border-slate-800 hover:bg-slate-750">
              <td className="px-2 py-1">{p.code}</td>
              <td className="px-2 py-1">{p.type === 'bull' ? '牛' : '熊'}</td>
              <td className="px-2 py-1 text-right">{p.strikePrice.toFixed(2)}</td>
              <td className="px-2 py-1 text-right">{p.callPrice?.toFixed(2) || '-'}</td>
              <td className="px-2 py-1">{p.maturityDate}</td>
              <td className="px-2 py-1 text-right">{formatQty(qty)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  </div>
);

/** 窝轮产品表格 */
const WarrantTable: React.FC<{ products: DerivativeProduct[]; mode: 'disappeared' | 'new' }> = ({ products, mode }) => (
  <div className="overflow-x-auto">
    <table className="w-full text-xs text-slate-300">
      <thead>
        <tr className="border-b border-slate-700 text-slate-400">
          <th className="px-2 py-1 text-left">代码</th>
          <th className="px-2 py-1 text-left">类型</th>
          <th className="px-2 py-1 text-right">行权价</th>
          <th className="px-2 py-1 text-left">到期日</th>
          <th className="px-2 py-1 text-right">{mode === 'disappeared' ? '街货正股数' : '发行正股数'}</th>
          <th className="px-2 py-1 text-right">引伸波幅</th>
        </tr>
      </thead>
      <tbody>
        {products.map(p => {
          const ratio = p.entitlementRatio > 0 ? p.entitlementRatio : 1;
          const qty = mode === 'disappeared' ? p.outstandingQty / ratio : (p.issueSize || 0) / ratio;
          return (
            <tr key={p.code} className="border-b border-slate-800 hover:bg-slate-750">
              <td className="px-2 py-1">{p.code}</td>
              <td className="px-2 py-1">{p.type === 'call' ? '认购' : '认沽'}</td>
              <td className="px-2 py-1 text-right">{p.strikePrice.toFixed(2)}</td>
              <td className="px-2 py-1">{p.maturityDate}</td>
              <td className="px-2 py-1 text-right">{formatQty(qty)}</td>
              <td className="px-2 py-1 text-right">{p.impliedVolatility ? `${(p.impliedVolatility * 100).toFixed(1)}%` : '-'}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  </div>
);

/**
 * 快照对比面板
 */
const SnapshotComparisonPanel: React.FC<{ underlying?: string | null }> = ({ underlying }) => {
  const [dates, setDates] = useState<string[]>([]);
  const [dateA, setDateA] = useState('');
  const [dateB, setDateB] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ComparisonResult | null>(null);
  const [summary, setSummary] = useState<TypeSummary[]>([]);

  // 加载可用日期
  useEffect(() => {
    fetchCacheDates().then(res => {
      setDates(res.dates);
      if (res.dates.length >= 2) {
        setDateA(res.dates[1]); // 较早
        setDateB(res.dates[0]); // 较晚
      }
    }).catch(console.error);
  }, []);

  const handleCompare = useCallback(async () => {
    if (!dateA || !dateB || dateA === dateB) return;
    setLoading(true);
    setResult(null);
    try {
      const [snapA, snapB] = await Promise.all([
        fetchSnapshot(dateA),
        fetchSnapshot(dateB),
      ]);

      // 按选中正股过滤
      const filterByUnderlying = (products: DerivativeProduct[]) => {
        if (!underlying) return products;
        const upper = underlying.trim().toUpperCase();
        return products.filter(p => p.underlying.toUpperCase() === upper);
      };

      const dataA = filterByUnderlying(snapA.data);
      const dataB = filterByUnderlying(snapB.data);

      const comp = computeComparison(dataA, dataB);
      setResult(comp);
      setSummary(computeSummary(comp));
    } catch (err) {
      console.error('Comparison error:', err);
    } finally {
      setLoading(false);
    }
  }, [dateA, dateB, underlying]);

  const canCompare = dateA && dateB && dateA !== dateB && !loading;

  // 分类产品
  const disCBBC = result?.disappeared.filter(p => p.type === 'bull' || p.type === 'bear') ?? [];
  const disWarrant = result?.disappeared.filter(p => p.type === 'call' || p.type === 'put') ?? [];
  const newCBBC = result?.newIssued.filter(p => p.type === 'bull' || p.type === 'bear') ?? [];
  const newWarrant = result?.newIssued.filter(p => p.type === 'call' || p.type === 'put') ?? [];

  return (
    <div className="bg-slate-800 rounded-xl border border-slate-700 p-4 space-y-4">
      <h3 className="text-sm font-semibold text-slate-200">快照对比</h3>

      {/* 日期选择器 */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <label className="text-xs text-slate-400">快照A（较早）</label>
          <select
            value={dateA}
            onChange={e => setDateA(e.target.value)}
            className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-xs text-slate-200"
          >
            <option value="">选择日期</option>
            {dates.map(d => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>
        <span className="text-slate-500 text-xs">→</span>
        <div className="flex items-center gap-2">
          <label className="text-xs text-slate-400">快照B（较晚）</label>
          <select
            value={dateB}
            onChange={e => setDateB(e.target.value)}
            className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-xs text-slate-200"
          >
            <option value="">选择日期</option>
            {dates.map(d => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>
        <button
          onClick={handleCompare}
          disabled={!canCompare}
          className="px-3 py-1.5 text-xs bg-blue-600 hover:bg-blue-700 text-white rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {loading ? '对比中...' : '对比'}
        </button>
      </div>

      {/* 汇总统计 */}
      {summary.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-slate-300">
            <thead>
              <tr className="border-b border-slate-700 text-slate-400">
                <th className="px-3 py-2 text-left">类型</th>
                <th className="px-3 py-2 text-right">消失数量</th>
                <th className="px-3 py-2 text-right">消失街货正股量</th>
                <th className="px-3 py-2 text-right">新发行数量</th>
                <th className="px-3 py-2 text-right">新发行正股量</th>
              </tr>
            </thead>
            <tbody>
              {summary.map(s => (
                <tr key={s.type} className="border-b border-slate-800">
                  <td className="px-3 py-2 font-medium">{s.label}</td>
                  <td className="px-3 py-2 text-right text-red-400">{s.disappearedCount}</td>
                  <td className="px-3 py-2 text-right text-red-400">{formatQty(s.disappearedStreetQty)}</td>
                  <td className="px-3 py-2 text-right text-green-400">{s.newIssuedCount}</td>
                  <td className="px-3 py-2 text-right text-green-400">{formatQty(s.newIssuedQty)}</td>
                </tr>
              ))}
              <tr className="border-t border-slate-600 font-semibold">
                <td className="px-3 py-2">合计</td>
                <td className="px-3 py-2 text-right text-red-400">{summary.reduce((s, r) => s + r.disappearedCount, 0)}</td>
                <td className="px-3 py-2 text-right text-red-400">{formatQty(summary.reduce((s, r) => s + r.disappearedStreetQty, 0))}</td>
                <td className="px-3 py-2 text-right text-green-400">{summary.reduce((s, r) => s + r.newIssuedCount, 0)}</td>
                <td className="px-3 py-2 text-right text-green-400">{formatQty(summary.reduce((s, r) => s + r.newIssuedQty, 0))}</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {/* 消失产品列表 */}
      {result && (result.disappeared.length > 0) && (
        <div className="space-y-2">
          <h4 className="text-xs font-medium text-red-400">消失产品（回收/到期）</h4>
          {disCBBC.length > 0 && (
            <CollapsibleSection title="牛熊证" count={disCBBC.length}>
              <CBBCTable products={disCBBC} mode="disappeared" />
            </CollapsibleSection>
          )}
          {disWarrant.length > 0 && (
            <CollapsibleSection title="窝轮" count={disWarrant.length}>
              <WarrantTable products={disWarrant} mode="disappeared" />
            </CollapsibleSection>
          )}
        </div>
      )}

      {/* 新发行产品列表 */}
      {result && (result.newIssued.length > 0) && (
        <div className="space-y-2">
          <h4 className="text-xs font-medium text-green-400">新发行产品</h4>
          {newCBBC.length > 0 && (
            <CollapsibleSection title="牛熊证" count={newCBBC.length}>
              <CBBCTable products={newCBBC} mode="new" />
            </CollapsibleSection>
          )}
          {newWarrant.length > 0 && (
            <CollapsibleSection title="窝轮" count={newWarrant.length}>
              <WarrantTable products={newWarrant} mode="new" />
            </CollapsibleSection>
          )}
        </div>
      )}

      {/* 无变化提示 */}
      {result && result.disappeared.length === 0 && result.newIssued.length === 0 && (
        <p className="text-sm text-slate-500 text-center py-4">两个快照之间无产品变化</p>
      )}
    </div>
  );
};

export default SnapshotComparisonPanel;
