import React from 'react';
import { createPortal } from 'react-dom';
import { DerivativeProduct, ProductCategory } from '@shared/types';

interface ProductDetailModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  products: DerivativeProduct[];
  category: ProductCategory;
  groups?: ProductDetailGroup[];
}

export interface ProductDetailGroup {
  title: string;
  products: DerivativeProduct[];
  category: ProductCategory;
}

interface ColumnDef {
  key: string;
  label: string;
  render: (p: DerivativeProduct) => React.ReactNode;
}

const fmt = (v: number | undefined, decimals = 2): string => {
  if (v == null || isNaN(v)) return '-';
  return v.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
};

const fmtInt = (v: number | undefined): string => {
  if (v == null || isNaN(v)) return '-';
  return Math.round(v).toLocaleString('en-US');
};

const fmtPct = (v: number | undefined): string => {
  if (v == null || isNaN(v)) return '-';
  return `${v.toFixed(2)}%`;
};

const WARRANT_COLUMNS: ColumnDef[] = [
  { key: 'code', label: 'DW Code', render: p => p.code },
  { key: 'listing', label: 'Listing', render: p => p.listingDate },
  { key: 'maturity', label: 'Maturity', render: p => p.maturityDate },
  { key: 'strike', label: 'Strike Price', render: p => fmt(p.strikePrice) },
  { key: 'ratio', label: 'Ent. Ratio', render: p => fmt(p.entitlementRatio, 4) },
  { key: 'issueSize', label: 'Total Issue Size', render: p => fmtInt(p.issueSize) },
  { key: 'osShares', label: '街货正股数', render: p => fmtInt(p.entitlementRatio > 0 ? p.outstandingQty / p.entitlementRatio : 0) },
  { key: 'osPct', label: 'O/S (%)', render: p => fmtPct(p.outstandingPct) },
  { key: 'delta', label: 'Delta (%)', render: p => p.delta != null ? fmtPct(p.delta) : '-' },
  { key: 'iv', label: 'Implied Vol.', render: p => p.impliedVolatility != null ? fmtPct(p.impliedVolatility) : '-' },
  { key: 'close', label: 'Closing Price', render: p => fmt(p.lastPrice, 3) },
];

const CBBC_COLUMNS: ColumnDef[] = [
  { key: 'code', label: 'CBBC Code', render: p => p.code },
  { key: 'listing', label: 'Listing', render: p => p.listingDate },
  { key: 'maturity', label: 'Maturity', render: p => p.maturityDate },
  { key: 'strike', label: 'Strike Price', render: p => fmt(p.strikePrice) },
  { key: 'callPrice', label: 'Call Price', render: p => fmt(p.callPrice) },
  { key: 'ratio', label: 'Ent. Ratio', render: p => fmt(p.entitlementRatio, 4) },
  { key: 'issueSize', label: 'Total Issue Size', render: p => fmtInt(p.issueSize) },
  { key: 'osShares', label: '街货正股数', render: p => fmtInt(p.entitlementRatio > 0 ? p.outstandingQty / p.entitlementRatio : 0) },
  { key: 'osPct', label: 'O/S (%)', render: p => fmtPct(p.outstandingPct) },
  { key: 'close', label: 'Closing Price', render: p => fmt(p.lastPrice, 3) },
];

const ProductDetailModal: React.FC<ProductDetailModalProps> = ({ open, onClose, title, products, category, groups }) => {
  if (!open) return null;

  const renderTable = (tableProducts: DerivativeProduct[], tableCategory: ProductCategory) => {
    const tableColumns = tableCategory === 'warrant' ? WARRANT_COLUMNS : CBBC_COLUMNS;
    return tableProducts.length === 0 ? (
      <div className="flex items-center justify-center text-slate-500 text-sm py-10">暂无数据</div>
    ) : (
      <table className="w-full text-xs text-slate-300">
        <thead className="sticky top-0 bg-slate-700 z-10">
          <tr>{tableColumns.map(col => <th key={col.key} className="px-3 py-2 text-left font-medium text-slate-200 whitespace-nowrap">{col.label}</th>)}</tr>
        </thead>
        <tbody>
          {tableProducts.map((p, i) => (
            <tr key={p.code + i} className="border-t border-slate-700/50 hover:bg-slate-700/30 transition-colors">
              {tableColumns.map(col => <td key={col.key} className="px-3 py-1.5 whitespace-nowrap">{col.render(p)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    );
  };

  const modal = (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
      onClick={onClose}
    >
      <div
        className="bg-slate-800 rounded-xl shadow-2xl border border-slate-600 w-[90vw] max-w-[1200px] flex flex-col"
        style={{ maxHeight: '80vh' }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-slate-700 shrink-0">
          <h2 className="text-sm font-semibold text-slate-100">{title}</h2>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white transition-colors text-lg leading-none p-1"
            aria-label="关闭"
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="overflow-auto flex-1 px-1">
          {groups?.length ? groups.map(group => (
            <section key={group.title}>
              <h3 className="sticky top-0 z-20 px-4 py-2 bg-slate-800 text-sm font-semibold text-slate-100 border-b border-slate-700">{group.title}（{group.products.length} 条）</h3>
              {renderTable(group.products, group.category)}
            </section>
          )) : renderTable(products, category)}
        </div>

        {/* Footer */}
        <div className="px-5 py-2 border-t border-slate-700 text-xs text-slate-500 shrink-0">
          共 {groups?.length ? groups.reduce((sum, group) => sum + group.products.length, 0) : products.length} 条记录
        </div>
      </div>
    </div>
  );

  return createPortal(modal, document.body);
};

export default ProductDetailModal;
