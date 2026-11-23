import React from 'react';

interface SummaryCardsProps {
  activeCbbcCount: number;
  activeWarrantCount: number;
  cbbcTotalValue: number;
  warrantTotalValue: number;
  cbbcIssueTotalValue: number;
  warrantIssueTotalValue: number;
  cbbcStreetValuePct: number;
  warrantStreetValuePct: number;
  cbbcIssueTotalQty: number;
  warrantIssueTotalQty: number;
  cbbcStreetTotalQty: number;
  warrantStreetTotalQty: number;
  cbbcStreetQtyPct: number;
  warrantStreetQtyPct: number;
  dataTimestamp: string;
  loading: boolean;
}

/** 格式化数值为千分位或缩写形式 */
function formatValue(value: number): string {
  if (value >= 1e8) return `${(value / 1e8).toFixed(2)} 亿`;
  if (value >= 1e4) return `${(value / 1e4).toFixed(1)} 万`;
  return value.toLocaleString('zh-CN');
}

/** 格式化大数量（份数），始终使用缩写 */
function formatQty(value: number): string {
  if (value >= 1e12) return `${(value / 1e12).toFixed(2)} 万亿`;
  if (value >= 1e8) return `${(value / 1e8).toFixed(2)} 亿`;
  if (value >= 1e4) return `${(value / 1e4).toFixed(1)} 万`;
  return value.toLocaleString('zh-CN');
}

/** 格式化百分比 */
function formatPct(value: number): string {
  return `${value.toFixed(2)}%`;
}

/** 格式化时间戳 */
function formatTimestamp(ts: string): string {
  if (!ts) return '-';
  try {
    const d = new Date(ts);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  } catch {
    return ts;
  }
}

const SkeletonCard: React.FC = () => (
  <div className="bg-slate-800 rounded-xl shadow-sm border border-slate-700 p-4 animate-pulse">
    <div className="h-4 bg-slate-700 rounded w-20 mb-3"></div>
    <div className="h-8 bg-slate-700 rounded w-28"></div>
  </div>
);

/**
 * 汇总指标卡片组件
 *
 * 布局（自上而下阅读顺序统一为「窝轮 → CBBC」，与到期分布拆分图保持一致）：
 *   顶部行（5 列）：活跃窝轮 → 活跃 CBBC → 窝轮街货总值 → CBBC 街货总值 → 数据更新时间
 *   第一行（4 列）：窝轮街货总量(正股数) | 窝轮街货总值 | CBBC 发行总量 | CBBC 发行量总值
 *   第二行（4 列）：窝轮发行总量(正股数) | 窝轮发行量总值 | CBBC 街货总量 | CBBC 街货总值
 *   第三行（4 列）：窝轮街货占比(量) | 窝轮街货占比(值) | CBBC 街货占比(量) | CBBC 街货占比(值)
 *
 * 视觉：左侧两列窝轮（橙色系）+ 右侧两列 CBBC（红色系），形成左右对称结构。
 */
const SummaryCards: React.FC<SummaryCardsProps> = (props) => {
  const { loading } = props;

  if (loading) {
    return (
      <div className="space-y-4 mb-6">
        <div className="grid grid-cols-5 gap-3">
          {Array.from({ length: 5 }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
        <div className="grid grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
        <div className="grid grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
        <div className="grid grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 mb-6">
      {/* 顶部行：活跃窝轮 → 活跃 CBBC → 窝轮街货总值 → CBBC 街货总值 → 数据更新时间 */}
      <div className="grid grid-cols-5 gap-3">
        <Card icon="📈" label="活跃窝轮" value={props.activeWarrantCount.toLocaleString()} color="text-orange-600" />
        <Card icon="📊" label="活跃 CBBC" value={props.activeCbbcCount.toLocaleString()} color="text-red-600" />
        <Card icon="💎" label="窝轮街货总值" value={formatValue(props.warrantTotalValue)} color="text-orange-600" />
        <Card icon="💰" label="CBBC 街货总值" value={formatValue(props.cbbcTotalValue)} color="text-red-600" />
        <Card icon="🕐" label="数据更新时间" value={formatTimestamp(props.dataTimestamp)} color="text-slate-300" />
      </div>

      {/* 第一行：窝轮街货总量(正股数) | 窝轮街货总值 | CBBC 发行总量 | CBBC 发行量总值 */}
      <div className="grid grid-cols-4 gap-3">
        <Card
          icon="🎯"
          label="窝轮街货总量(正股数)"
          value={formatQty(props.warrantStreetTotalQty)}
          color="text-orange-600"
          sub="逐只 ÷ 行权比例"
        />
        <Card
          icon="💎"
          label="窝轮街货总值"
          value={formatValue(props.warrantTotalValue)}
          color="text-orange-600"
        />
        <Card
          icon="📦"
          label="CBBC 发行总量"
          value={formatQty(props.cbbcIssueTotalQty)}
          color="text-red-500"
        />
        <Card
          icon="🏦"
          label="CBBC 发行量总值"
          value={formatValue(props.cbbcIssueTotalValue)}
          color="text-red-500"
        />
      </div>

      {/* 第二行：窝轮发行总量(正股数) | 窝轮发行量总值 | CBBC 街货总量 | CBBC 街货总值 */}
      <div className="grid grid-cols-4 gap-3">
        <Card
          icon="📋"
          label="窝轮发行总量(正股数)"
          value={formatQty(props.warrantIssueTotalQty)}
          color="text-orange-500"
          sub="逐只 ÷ 行权比例"
        />
        <Card
          icon="🏛️"
          label="窝轮发行量总值"
          value={formatValue(props.warrantIssueTotalValue)}
          color="text-orange-500"
        />
        <Card
          icon="🎯"
          label="CBBC 街货总量"
          value={formatQty(props.cbbcStreetTotalQty)}
          color="text-red-600"
        />
        <Card
          icon="💰"
          label="CBBC 街货总值"
          value={formatValue(props.cbbcTotalValue)}
          color="text-red-600"
        />
      </div>

      {/* 第三行：窝轮街货占比(量) | 窝轮街货占比(值) | CBBC 街货占比(量) | CBBC 街货占比(值) */}
      <div className="grid grid-cols-4 gap-3">
        <Card
          icon="📊"
          label="窝轮街货占比(量)"
          value={formatPct(props.warrantStreetQtyPct)}
          color="text-orange-500"
          sub="正股数街货 / 正股数发行"
        />
        <Card
          icon="📊"
          label="窝轮街货占比(值)"
          value={formatPct(props.warrantStreetValuePct)}
          color="text-orange-500"
          sub="街货总值 / 发行量总值"
        />
        <Card
          icon="📊"
          label="CBBC 街货占比(量)"
          value={formatPct(props.cbbcStreetQtyPct)}
          color="text-red-500"
          sub="街货总量 / 发行总量"
        />
        <Card
          icon="📊"
          label="CBBC 街货占比(值)"
          value={formatPct(props.cbbcStreetValuePct)}
          color="text-red-500"
          sub="街货总值 / 发行量总值"
        />
      </div>
    </div>
  );
};

/** 单个指标卡片 */
const Card: React.FC<{
  icon: string;
  label: string;
  value: string;
  color: string;
  sub?: string;
}> = ({ icon, label, value, color, sub }) => (
  <div className="bg-slate-800 rounded-xl shadow-sm border border-slate-700 p-4 hover:shadow-md hover:border-slate-600 transition-all">
    <div className="flex items-center gap-2 mb-1.5">
      <span className="text-base">{icon}</span>
      <span className="text-xs text-slate-400">{label}</span>
    </div>
    <div className={`text-xl font-bold ${color}`}>{value}</div>
    {sub && <div className="text-xs text-slate-500 mt-1">{sub}</div>}
  </div>
);

export default SummaryCards;
