// ========== 枚举 ==========

/** 产品类型 */
export type ProductType = 'bull' | 'bear' | 'call' | 'put';

/** 产品大类 */
export type ProductCategory = 'cbbc' | 'warrant';

// ========== 核心数据模型 ==========

/** 统一衍生品产品接口 */
export interface DerivativeProduct {
  /** 产品代码（如 "69001"） */
  code: string;
  /** 产品名称 */
  name: string;
  /** 类型：牛证/熊证/认购轮/认沽轮 */
  type: ProductType;
  /** 大类：牛熊证/窝轮 */
  category: ProductCategory;
  /** 正股代码（如 "HSI"、"00700"） */
  underlying: string;
  /** CSV 中记录的正股最新价/最近交易日收盘价（可选） */
  underlyingPrice?: number;
  /** 发行商 */
  issuer: string;
  /** 行使价 */
  strikePrice: number;
  /** 收回价（仅 CBBC） */
  callPrice?: number;
  /** 到期日 (YYYY-MM-DD) */
  maturityDate: string;
  /** 上市日 (YYYY-MM-DD) */
  listingDate: string;
  /** 发行总量（份） */
  issueSize: number;
  /** 街货量（份） */
  outstandingQty: number;
  /** 街货量百分比 */
  outstandingPct: number;
  /** 成交额 */
  turnover: number;
  /** 最新价 */
  lastPrice: number;
  /** 换股比率 */
  entitlementRatio: number;
  /** 对冲值百分比（仅窝轮，CBBC 为 undefined） */
  delta?: number;
  /** 引伸波幅百分比（仅窝轮，CBBC 为 undefined） */
  impliedVolatility?: number;
}

// ========== API 响应类型 ==========

/** API 标准响应（含缓存标记） */
export interface ApiResponse<T> {
  data: T;
  /** 是否为缓存数据 */
  stale: boolean;
  /** 数据时间戳 */
  timestamp: string;
  /** 数据源日期 (YYYY-MM-DD) */
  dataDate: string;
}

/** 正股列表项 */
export interface UnderlyingItem {
  /** 正股代码 */
  code: string;
  /** 关联产品数量 */
  productCount: number;
  /** CBBC 数量 */
  cbbcCount: number;
  /** 窝轮数量 */
  warrantCount: number;
}

// ========== 筛选条件类型 ==========

/** 筛选条件 */
export interface FilterCriteria {
  /** 产品大类筛选 */
  categories: ProductCategory[];
  /** 产品类型筛选 */
  types: ProductType[];
  /** 行使价最小值 */
  strikePriceMin?: number;
  /** 行使价最大值 */
  strikePriceMax?: number;
  /** 收回价最小值（仅 CBBC） */
  callPriceMin?: number;
  /** 收回价最大值（仅 CBBC） */
  callPriceMax?: number;
  /** 到期日起始 */
  maturityDateStart?: string;
  /** 到期日结束 */
  maturityDateEnd?: string;
}

/** 默认筛选条件 */
export const DEFAULT_FILTER: FilterCriteria = {
  categories: ['cbbc', 'warrant'],
  types: ['bull', 'bear', 'call', 'put'],
};

// ========== 分析结果类型 ==========

/** 各类型占比统计 */
export interface TypeRatio {
  type: ProductType;
  label: string;
  count: number;
  ratio: number; // 0-100 百分比
}

/** 街货量加权占比统计 */
export interface WeightedRatio {
  type: ProductType;
  label: string;
  weightedValue: number;  // Σ(outstandingQty × lastPrice)
  ratio: number;          // 占全量比例 0-100
}

/** 到期分布数据点 */
export interface ExpiryDistributionItem {
  date: string;           // 到期日或月份
  cbbcCount: number;
  warrantCount: number;
  totalCount: number;
  cbbcValue: number;      // CBBC 街货总值
  callWarrantValue: number;  // 购轮街货总值（认购证 Σ(outstandingQty × lastPrice)）
  putWarrantValue: number;   // 沽轮街货总值（认沽证 Σ(outstandingQty × lastPrice)）
  totalValue: number;
  // —— 新增：到期维度聚合指标（折线图） ——
  /** 到期窝轮街货总量(正股数) = Σ(outstandingQty / entitlementRatio) */
  warrantStreetQtyShares: number;
  /** 到期购轮(认购证)街货总量(正股数) */
  callStreetQtyShares: number;
  /** 到期沽轮(认沽证)街货总量(正股数) */
  putStreetQtyShares: number;
  /** 到期认购证数量 */
  callWarrantCount: number;
  /** 到期认沽证数量 */
  putWarrantCount: number;
  /** 加权窝轮行权价 = Σ((该窝轮正股数 / 到期窝轮正股数总量) × strikePrice) */
  warrantWeightedStrike: number;
  /** 购轮(认购证)加权行权价 = Σ(认购证正股数 × strikePrice) / Σ(认购证正股数) */
  callWarrantWeightedStrike: number;
  /** 沽轮(认沽证)加权行权价 = Σ(认沽证正股数 × strikePrice) / Σ(认沽证正股数) */
  putWarrantWeightedStrike: number;
  /** 到期牛熊证街货总量 = Σ(outstandingQty)（份数，向后兼容） */
  cbbcStreetQty: number;
  /** 加权牛熊证行权价 = Σ((outstandingQty / 到期CBBC街货总量) × strikePrice)（合并，向后兼容） */
  cbbcWeightedStrike: number;
  // —— 新增：牛/熊拆分字段 ——
  /** 到期牛证数量 */
  bullCount: number;
  /** 到期熊证数量 */
  bearCount: number;
  /** 到期牛证街货总值 = Σ(outstandingQty × lastPrice) */
  bullValue: number;
  /** 到期熊证街货总值 = Σ(outstandingQty × lastPrice) */
  bearValue: number;
  /** 到期牛证街货(正股数) = Σ(outstandingQty / entitlementRatio) */
  bullStreetQtyShares: number;
  /** 到期熊证街货(正股数) = Σ(outstandingQty / entitlementRatio) */
  bearStreetQtyShares: number;
  /** 牛证加权行权价 = Σ(牛证正股数 × strikePrice) / Σ(牛证正股数) */
  bullWeightedStrike: number;
  /** 熊证加权行权价 = Σ(熊证正股数 × strikePrice) / Σ(熊证正股数) */
  bearWeightedStrike: number;
  // —— 新增：券商加权行权价（按发行量正股数加权） ——
  /** 购轮券商加权行权价 = Σ(认购证发行量正股数 × strikePrice) / Σ(认购证发行量正股数) */
  callIssuerWeightedStrike: number;
  /** 沽轮券商加权行权价 = Σ(认沽证发行量正股数 × strikePrice) / Σ(认沽证发行量正股数) */
  putIssuerWeightedStrike: number;
  /** 牛证券商加权行权价 = Σ(牛证发行量正股数 × strikePrice) / Σ(牛证发行量正股数) */
  bullIssuerWeightedStrike: number;
  /** 熊证券商加权行权价 = Σ(熊证发行量正股数 × strikePrice) / Σ(熊证发行量正股数) */
  bearIssuerWeightedStrike: number;
}

/** 到期对照图数据点：指定类型窝轮与指定回收价 CBBC 的组合统计 */
export interface ExpiryComparisonItem {
  date: string;
  warrantCount: number;
  warrantStreetQtyShares: number;
  cbbcStreetQtyShares: number;
}

/** 回收价分布数据点 */
export interface CallPriceDistributionItem {
  rangeLabel: string;     // 区间标签（如 "19000-19500"）
  rangeMin: number;
  rangeMax: number;
  bullCount: number;
  bearCount: number;
  totalCount: number;
  bullOutstanding: number;  // 牛证街货总量
  bearOutstanding: number;  // 熊证街货总量
  bullStreetQtyShares: number;  // 牛证街货(正股数) = Σ(outstandingQty / entitlementRatio)
  bearStreetQtyShares: number;  // 熊证街货(正股数) = Σ(outstandingQty / entitlementRatio)
}

/** 行权价分布数据点 */
export interface StrikePriceDistributionItem {
  rangeLabel: string;     // 区间标签
  rangeMin: number;
  rangeMax: number;
  bullCount: number;
  bearCount: number;
  callCount: number;
  putCount: number;
  totalCount: number;
  callStreetQtyShares: number;  // 购轮街货(正股数) = Σ(认购证 outstandingQty / entitlementRatio)
  putStreetQtyShares: number;   // 沽轮街货(正股数) = Σ(认沽证 outstandingQty / entitlementRatio)
}

/** 发行日期分布数据点（按上市日分组） */
export interface ListingDateDistributionItem {
  date: string;  // 上市日 YYYY-MM-DD
  // 窝轮
  callCount: number;
  putCount: number;
  callIssueQtyShares: number;   // 购轮发行正股数 = Σ(issueSize / entitlementRatio)
  putIssueQtyShares: number;    // 沽轮发行正股数
  callIssuerWeightedStrike: number; // 购轮券商加权行权价
  putIssuerWeightedStrike: number;  // 沽轮券商加权行权价
  // CBBC
  bullCount: number;
  bearCount: number;
  bullIssueQtyShares: number;   // 牛证发行正股数
  bearIssueQtyShares: number;   // 熊证发行正股数
  bullIssuerWeightedStrike: number; // 牛证券商加权行权价
  bearIssuerWeightedStrike: number; // 熊证券商加权行权价
}

// ========== 分析结果汇总 ==========

/** 分析结果集合 */
export interface AnalyticsResult {
  /** 活跃产品数量占比 */
  typeRatios: TypeRatio[];
  /** 街货量加权占比 */
  weightedRatios: WeightedRatio[];
  /** 到期分布 */
  expiryDistribution: ExpiryDistributionItem[];
  /** 回收价分布（仅 CBBC） */
  callPriceDistribution: CallPriceDistributionItem[];
  /** 行权价分布 */
  strikePriceDistribution: StrikePriceDistributionItem[];
  /** 发行日期分布（按上市日） */
  listingDateDistribution: ListingDateDistributionItem[];
  /** 汇总指标 */
  summary: {
    activeCbbcCount: number;
    activeWarrantCount: number;
    /** CBBC 街货总值（街货量 × 价格） */
    cbbcTotalValue: number;
    /** 窝轮街货总值（街货量 × 价格） */
    warrantTotalValue: number;
    /** CBBC 发行量总值（发行总量 × 价格） */
    cbbcIssueTotalValue: number;
    /** 窝轮发行量总值（发行总量 × 价格） */
    warrantIssueTotalValue: number;
    /** CBBC 街货总值占发行量总值百分比 */
    cbbcStreetValuePct: number;
    /** 窝轮街货总值占发行量总值百分比 */
    warrantStreetValuePct: number;
    /** CBBC 发行总量（份，不乘价格） */
    cbbcIssueTotalQty: number;
    /** 窝轮发行总量（换算正股数：逐只 issueSize / entitlementRatio） */
    warrantIssueTotalQty: number;
    /** CBBC 街货总量（份，不乘价格） */
    cbbcStreetTotalQty: number;
    /** 窝轮街货总量（换算正股数：逐只 outstandingQty / entitlementRatio） */
    warrantStreetTotalQty: number;
    /** CBBC 街货总量占发行总量百分比 */
    cbbcStreetQtyPct: number;
    /** 窝轮街货占比(量)：换算正股数的街货总量 / 换算正股数的发行总量 */
    warrantStreetQtyPct: number;
    dataTimestamp: string;
  };
}

// ========== 产品类型标签映射 ==========

export const TYPE_LABELS: Record<ProductType, string> = {
  bull: '牛证',
  bear: '熊证',
  call: '认购轮',
  put: '认沽轮',
};

export const TYPE_COLORS: Record<ProductType, string> = {
  bull: '#ef4444',   // 红色 — 看涨暖色
  bear: '#3b82f6',   // 蓝色 — 看跌冷色
  call: '#f97316',   // 橙色 — 看涨暖色
  put: '#8b5cf6',    // 紫色 — 看跌冷色
};

export const CATEGORY_LABELS: Record<ProductCategory, string> = {
  cbbc: '牛熊证',
  warrant: '窝轮',
};
