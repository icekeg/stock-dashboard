import {
  DerivativeProduct,
  ProductType,
  TypeRatio,
  WeightedRatio,
  ExpiryDistributionItem,
  ExpiryComparisonItem,
  CallPriceDistributionItem,
  StrikePriceDistributionItem,
  ListingDateDistributionItem,
  TYPE_LABELS,
} from './types';

/**
 * 计算价格区间内的到期对照数据。
 * 窝轮按到期日分组；CBBC 街货量与到期日无关，作为水平线复制到每个窝轮到期日。
 */
export function calcExpiryComparison(
  products: DerivativeProduct[],
  warrantType: 'put' | 'call',
  cbbcType: 'bull' | 'bear',
  minPrice?: number,
  maxPrice?: number,
): ExpiryComparisonItem[] {
  const inRange = (value: number | undefined): boolean => (
    value !== undefined && Number.isFinite(value)
    && (minPrice === undefined || value >= minPrice)
    && (maxPrice === undefined || value <= maxPrice)
  );
  const warrants = products.filter(p => p.category === 'warrant' && p.type === warrantType && inRange(p.strikePrice));
  const cbbc = products.filter(p => p.category === 'cbbc' && p.type === cbbcType && inRange(p.callPrice));
  const cbbcStreetQtyShares = cbbc.reduce((total, p) => total + p.outstandingQty / (p.entitlementRatio > 0 ? p.entitlementRatio : 1), 0);
  const grouped = new Map<string, ExpiryComparisonItem>();
  for (const product of warrants) {
    const item = grouped.get(product.maturityDate) || {
      date: product.maturityDate,
      warrantCount: 0,
      warrantStreetQtyShares: 0,
      cbbcStreetQtyShares,
    };
    item.warrantCount += 1;
    item.warrantStreetQtyShares += product.outstandingQty / (product.entitlementRatio > 0 ? product.entitlementRatio : 1);
    grouped.set(product.maturityDate, item);
  }
  return [...grouped.values()].sort((a, b) => a.date.localeCompare(b.date));
}

/** 从加载结果中取得最后一个有效正股价格；休市时该值来自最近缓存交易日。 */
export function getLatestUnderlyingPrice(products: DerivativeProduct[]): number | undefined {
  for (let i = products.length - 1; i >= 0; i--) {
    const value = products[i].underlyingPrice;
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) return value;
  }
  return undefined;
}

// ========== 4.1 活跃产品数量占比 & 街货量加权占比 ==========

/**
 * 计算各类型产品数量占比
 */
export function calcTypeRatios(filteredProducts: DerivativeProduct[]): TypeRatio[] {
  const total = filteredProducts.length;
  const counts: Record<ProductType, number> = { bull: 0, bear: 0, call: 0, put: 0 };

  for (const p of filteredProducts) {
    counts[p.type]++;
  }

  return (['bull', 'bear', 'call', 'put'] as ProductType[]).map(type => ({
    type,
    label: TYPE_LABELS[type],
    count: counts[type],
    ratio: total > 0 ? (counts[type] / total) * 100 : 0,
  }));
}

/**
 * 计算街货量加权总值占比
 * 关键：分母为全量未回收产品（allProducts），不受筛选条件影响
 */
export function calcWeightedRatios(
  filteredProducts: DerivativeProduct[],
  allProducts: DerivativeProduct[]
): WeightedRatio[] {
  // 分母：全量未回收产品的总加权值
  const totalWeightedValue = allProducts.reduce(
    (sum, p) => sum + (p.outstandingQty * (p.lastPrice || 0)),
    0
  );

  // 分子：按类型统计筛选后产品的加权值
  const weightedByType: Record<ProductType, number> = { bull: 0, bear: 0, call: 0, put: 0 };

  for (const p of filteredProducts) {
    weightedByType[p.type] += p.outstandingQty * (p.lastPrice || 0);
  }

  return (['bull', 'bear', 'call', 'put'] as ProductType[]).map(type => ({
    type,
    label: TYPE_LABELS[type],
    weightedValue: weightedByType[type],
    ratio: totalWeightedValue > 0 ? (weightedByType[type] / totalWeightedValue) * 100 : 0,
  }));
}

// ========== 4.2 到期分布统计 ==========

/**
 * 按到期日分组统计数量和总值，并计算 4 个新增聚合指标
 * @param aggregateByMonth 是否按月聚合
 */
export function calcExpiryDistribution(
  products: DerivativeProduct[],
  aggregateByMonth = false
): ExpiryDistributionItem[] {
  // 中间累加结构：在 ExpiryDistributionItem 基础上附带加权行权价计算所需的临时数据
  interface Accumulator extends ExpiryDistributionItem {
    _warrantStrikeSum: number;
    _callStrikeSum: number;
    _putStrikeSum: number;
    _cbbcStrikeSum: number;
    _bullStrikeSum: number;
    _bearStrikeSum: number;
    // 券商加权行权价临时字段（按发行量正股数加权）
    _callIssueQtyShares: number;
    _putIssueQtyShares: number;
    _bullIssueQtyShares: number;
    _bearIssueQtyShares: number;
    _callIssueStrikeSum: number;
    _putIssueStrikeSum: number;
    _bullIssueStrikeSum: number;
    _bearIssueStrikeSum: number;
  }

  const map = new Map<string, Accumulator>();

  for (const p of products) {
    const key = aggregateByMonth
      ? p.maturityDate.substring(0, 7)  // YYYY-MM
      : p.maturityDate;                   // YYYY-MM-DD

    if (!map.has(key)) {
      map.set(key, {
        date: key,
        cbbcCount: 0,
        warrantCount: 0,
        totalCount: 0,
        cbbcValue: 0,
        callWarrantValue: 0,
        putWarrantValue: 0,
        totalValue: 0,
        warrantStreetQtyShares: 0,
        callStreetQtyShares: 0,
        putStreetQtyShares: 0,
        callWarrantCount: 0,
        putWarrantCount: 0,
        warrantWeightedStrike: 0,
        callWarrantWeightedStrike: 0,
        putWarrantWeightedStrike: 0,
        cbbcStreetQty: 0,
        cbbcWeightedStrike: 0,
        bullCount: 0,
        bearCount: 0,
        bullValue: 0,
        bearValue: 0,
        bullStreetQtyShares: 0,
        bearStreetQtyShares: 0,
        bullWeightedStrike: 0,
        bearWeightedStrike: 0,
        callIssuerWeightedStrike: 0,
        putIssuerWeightedStrike: 0,
        bullIssuerWeightedStrike: 0,
        bearIssuerWeightedStrike: 0,
        _warrantStrikeSum: 0,
        _callStrikeSum: 0,
        _putStrikeSum: 0,
        _cbbcStrikeSum: 0,
        _bullStrikeSum: 0,
        _bearStrikeSum: 0,
        _callIssueQtyShares: 0,
        _putIssueQtyShares: 0,
        _bullIssueQtyShares: 0,
        _bearIssueQtyShares: 0,
        _callIssueStrikeSum: 0,
        _putIssueStrikeSum: 0,
        _bullIssueStrikeSum: 0,
        _bearIssueStrikeSum: 0,
      });
    }

    const item = map.get(key)!;
    const value = p.outstandingQty * (p.lastPrice || 0);

    if (p.category === 'cbbc') {
      item.cbbcCount++;
      item.cbbcValue += value;
      // 牛熊证街货总量（份数） = Σ(outstandingQty)
      item.cbbcStreetQty += p.outstandingQty;
      // 临时累加：outstandingQty × strikePrice
      item._cbbcStrikeSum += p.outstandingQty * p.strikePrice;
      // 牛/熊拆分
      const cbbcRatio = p.entitlementRatio > 0 ? p.entitlementRatio : 1;
      const cbbcShares = p.outstandingQty / cbbcRatio;
      if (p.type === 'bull') {
        item.bullCount++;
        item.bullValue += value;
        item.bullStreetQtyShares += cbbcShares;
        item._bullStrikeSum += cbbcShares * p.strikePrice;
        // 券商加权：发行量正股数
        const bullIssueShares = (p.issueSize || 0) / cbbcRatio;
        item._bullIssueQtyShares += bullIssueShares;
        item._bullIssueStrikeSum += bullIssueShares * p.strikePrice;
      } else {
        item.bearCount++;
        item.bearValue += value;
        item.bearStreetQtyShares += cbbcShares;
        item._bearStrikeSum += cbbcShares * p.strikePrice;
        // 券商加权：发行量正股数
        const bearIssueShares = (p.issueSize || 0) / cbbcRatio;
        item._bearIssueQtyShares += bearIssueShares;
        item._bearIssueStrikeSum += bearIssueShares * p.strikePrice;
      }
    } else {
      item.warrantCount++;
      // 窝轮街货总量(正股数) = Σ(outstandingQty / entitlementRatio)
      const ratio = p.entitlementRatio > 0 ? p.entitlementRatio : 1;
      const shares = p.outstandingQty / ratio;
      item.warrantStreetQtyShares += shares;
      // 临时累加：正股数 × strikePrice
      item._warrantStrikeSum += shares * p.strikePrice;
      // 按认购/认沽拆分统计
      if (p.type === 'call') {
        item.callWarrantCount++;
        item.callStreetQtyShares += shares;
        item._callStrikeSum += shares * p.strikePrice;
        item.callWarrantValue += value;
        // 券商加权：发行量正股数
        const callIssueShares = (p.issueSize || 0) / ratio;
        item._callIssueQtyShares += callIssueShares;
        item._callIssueStrikeSum += callIssueShares * p.strikePrice;
      } else {
        item.putWarrantCount++;
        item.putStreetQtyShares += shares;
        item._putStrikeSum += shares * p.strikePrice;
        item.putWarrantValue += value;
        // 券商加权：发行量正股数
        const putIssueShares = (p.issueSize || 0) / ratio;
        item._putIssueQtyShares += putIssueShares;
        item._putIssueStrikeSum += putIssueShares * p.strikePrice;
      }
    }
    item.totalCount++;
    item.totalValue += value;
  }

  // 二次遍历：计算加权行权价
  const result: ExpiryDistributionItem[] = [];
  for (const acc of map.values()) {
    // 加权窝轮行权价 = Σ(正股数 × strikePrice) / 窝轮正股数总量
    acc.warrantWeightedStrike = acc.warrantStreetQtyShares > 0
      ? acc._warrantStrikeSum / acc.warrantStreetQtyShares
      : 0;
    // 购轮加权行权价 = Σ(认购证正股数 × strikePrice) / 认购证正股数总量
    acc.callWarrantWeightedStrike = acc.callStreetQtyShares > 0
      ? acc._callStrikeSum / acc.callStreetQtyShares
      : 0;
    // 沽轮加权行权价 = Σ(认沽证正股数 × strikePrice) / 认沽证正股数总量
    acc.putWarrantWeightedStrike = acc.putStreetQtyShares > 0
      ? acc._putStrikeSum / acc.putStreetQtyShares
      : 0;
    // 加权牛熊证行权价 = Σ(outstandingQty × strikePrice) / CBBC 街货总量
    acc.cbbcWeightedStrike = acc.cbbcStreetQty > 0
      ? acc._cbbcStrikeSum / acc.cbbcStreetQty
      : 0;
    // 牛证加权行权价 = Σ(牛证正股数 × strikePrice) / 牛证正股数总量
    acc.bullWeightedStrike = acc.bullStreetQtyShares > 0
      ? acc._bullStrikeSum / acc.bullStreetQtyShares
      : 0;
    // 熊证加权行权价 = Σ(熊证正股数 × strikePrice) / 熊证正股数总量
    acc.bearWeightedStrike = acc.bearStreetQtyShares > 0
      ? acc._bearStrikeSum / acc.bearStreetQtyShares
      : 0;
    // 券商加权行权价（按发行量正股数加权）
    acc.callIssuerWeightedStrike = acc._callIssueQtyShares > 0
      ? acc._callIssueStrikeSum / acc._callIssueQtyShares
      : 0;
    acc.putIssuerWeightedStrike = acc._putIssueQtyShares > 0
      ? acc._putIssueStrikeSum / acc._putIssueQtyShares
      : 0;
    acc.bullIssuerWeightedStrike = acc._bullIssueQtyShares > 0
      ? acc._bullIssueStrikeSum / acc._bullIssueQtyShares
      : 0;
    acc.bearIssuerWeightedStrike = acc._bearIssueQtyShares > 0
      ? acc._bearIssueStrikeSum / acc._bearIssueQtyShares
      : 0;

    // 输出时去掉临时字段
    const {
      _warrantStrikeSum, _callStrikeSum, _putStrikeSum, _cbbcStrikeSum, _bullStrikeSum, _bearStrikeSum,
      _callIssueQtyShares, _putIssueQtyShares, _bullIssueQtyShares, _bearIssueQtyShares,
      _callIssueStrikeSum, _putIssueStrikeSum, _bullIssueStrikeSum, _bearIssueStrikeSum,
      ...item
    } = acc;
    result.push(item);
  }

  return result.sort((a, b) => a.date.localeCompare(b.date));
}

// ========== 辅助：安全求最小/最大值 ==========

/**
 * 安全求数组最小值（避免 Math.min(...arr) 在大数组上栈溢出）
 * Math.min(...arr) 会将数组展开为函数参数，当 arr.length > ~65536 时
 * 会触发 "Maximum call stack size exceeded"，导致页面卡死。
 */
function safeMin(arr: number[]): number {
  let min = Infinity;
  for (let i = 0; i < arr.length; i++) {
    if (arr[i] < min) min = arr[i];
  }
  return min;
}

function safeMax(arr: number[]): number {
  let max = -Infinity;
  for (let i = 0; i < arr.length; i++) {
    if (arr[i] > max) max = arr[i];
  }
  return max;
}

// ========== 4.3 回收价分布统计 ==========

export const CBBC_CALL_PRICE_BIN_SIZE = 20;

export function hasFixedCbbcCallPriceBins(data: CallPriceDistributionItem[]): boolean {
  return data.every((item) => item.rangeMax - item.rangeMin === CBBC_CALL_PRICE_BIN_SIZE);
}

/**
 * 计算自适应区间档距
 * 确保分组数量在 targetBins (10-30) 之间
 */
function calcAdaptiveBinSize(min: number, max: number, targetBins = 20): number {
  const range = max - min;
  if (range <= 0) return 1;

  const rawBin = range / targetBins;
  // 取最接近的"好看"的数字: 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000...
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawBin)));
  const candidates = [1, 2, 5, 10].map(m => m * magnitude);

  let bestBin = candidates[0];
  let bestDiff = Infinity;

  for (const bin of candidates) {
    const numBins = Math.ceil(range / bin);
    const diff = Math.abs(numBins - targetBins);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestBin = bin;
    }
  }

  return bestBin;
}

/**
 * 计算 CBBC 回收价分布
 * 仅包含有 callPrice 的产品（即 CBBC），牛证/熊证分类统计
 */
export function calcCallPriceDistribution(
  products: DerivativeProduct[]
): CallPriceDistributionItem[] {
  // 筛选出有回收价的 CBBC 产品
  const cbbcProducts = products.filter(p => p.category === 'cbbc' && p.callPrice !== undefined && p.callPrice > 0);

  if (cbbcProducts.length === 0) return [];

  const prices = cbbcProducts.map(p => p.callPrice!);
  const minPrice = safeMin(prices);
  const maxPrice = safeMax(prices);

  const binSize = CBBC_CALL_PRICE_BIN_SIZE;
  const binStart = Math.floor(minPrice / binSize) * binSize;
  const binEnd = Math.max(Math.ceil(maxPrice / binSize) * binSize, binStart + binSize);

  const bins: CallPriceDistributionItem[] = [];

  for (let start = binStart; start < binEnd; start += binSize) {
    const end = start + binSize;
    bins.push({
      rangeLabel: `${start}-${end}`,
      rangeMin: start,
      rangeMax: end,
      bullCount: 0,
      bearCount: 0,
      totalCount: 0,
      bullOutstanding: 0,
      bearOutstanding: 0,
      bullStreetQtyShares: 0,
      bearStreetQtyShares: 0,
    });
  }

  for (const p of cbbcProducts) {
    const binIdx = Math.min(
      Math.floor((p.callPrice! - binStart) / binSize),
      bins.length - 1
    );
    if (binIdx < 0 || binIdx >= bins.length) continue;

    const bin = bins[binIdx];
    const outstanding = p.outstandingQty * (p.lastPrice || 0);
    const ratio = p.entitlementRatio > 0 ? p.entitlementRatio : 1;
    const shares = p.outstandingQty / ratio;

    if (p.type === 'bull') {
      bin.bullCount++;
      bin.bullOutstanding += outstanding;
      bin.bullStreetQtyShares += shares;
    } else {
      bin.bearCount++;
      bin.bearOutstanding += outstanding;
      bin.bearStreetQtyShares += shares;
    }
    bin.totalCount++;
  }

  return bins.filter(b => b.totalCount > 0);
}

// ========== 4.4 行权价分布统计 ==========

/**
 * 计算所有产品的行权价分布
 * 四种类型分类统计
 */
export function calcStrikePriceDistribution(
  products: DerivativeProduct[]
): StrikePriceDistributionItem[] {
  if (products.length === 0) return [];

  const prices = products.map(p => p.strikePrice).filter(p => p > 0);
  if (prices.length === 0) return [];

  const minPrice = safeMin(prices);
  const maxPrice = safeMax(prices);

  const binSize = calcAdaptiveBinSize(minPrice, maxPrice);
  const binStart = Math.floor(minPrice / binSize) * binSize;
  const binEnd = Math.max(Math.ceil(maxPrice / binSize) * binSize, binStart + binSize);

  const bins: StrikePriceDistributionItem[] = [];

  for (let start = binStart; start < binEnd; start += binSize) {
    const end = start + binSize;
    bins.push({
      rangeLabel: `${start}-${end}`,
      rangeMin: start,
      rangeMax: end,
      bullCount: 0,
      bearCount: 0,
      callCount: 0,
      putCount: 0,
      totalCount: 0,
      callStreetQtyShares: 0,
      putStreetQtyShares: 0,
    });
  }

  for (const p of products) {
    if (p.strikePrice <= 0) continue;

    const binIdx = Math.min(
      Math.floor((p.strikePrice - binStart) / binSize),
      bins.length - 1
    );
    if (binIdx < 0 || binIdx >= bins.length) continue;

    const bin = bins[binIdx];
    const ratio = p.entitlementRatio > 0 ? p.entitlementRatio : 1;
    const shares = p.outstandingQty / ratio;

    switch (p.type) {
      case 'bull': bin.bullCount++; break;
      case 'bear': bin.bearCount++; break;
      case 'call': bin.callCount++; bin.callStreetQtyShares += shares; break;
      case 'put': bin.putCount++; bin.putStreetQtyShares += shares; break;
    }
    bin.totalCount++;
  }

  return bins.filter(b => b.totalCount > 0);
}

// ========== 4.5 发行日期分布统计 ==========

/**
 * 计算按上市日(listingDate)分组的发行统计
 */
export function calcListingDateDistribution(
  products: DerivativeProduct[]
): ListingDateDistributionItem[] {
  if (products.length === 0) return [];

  interface Acc {
    callCount: number; putCount: number; bullCount: number; bearCount: number;
    callIssueQtyShares: number; putIssueQtyShares: number;
    bullIssueQtyShares: number; bearIssueQtyShares: number;
    _callStrikeSum: number; _putStrikeSum: number;
    _bullStrikeSum: number; _bearStrikeSum: number;
  }

  const map = new Map<string, Acc>();

  for (const p of products) {
    const key = p.listingDate;
    if (!key) continue;

    if (!map.has(key)) {
      map.set(key, {
        callCount: 0, putCount: 0, bullCount: 0, bearCount: 0,
        callIssueQtyShares: 0, putIssueQtyShares: 0,
        bullIssueQtyShares: 0, bearIssueQtyShares: 0,
        _callStrikeSum: 0, _putStrikeSum: 0,
        _bullStrikeSum: 0, _bearStrikeSum: 0,
      });
    }

    const item = map.get(key)!;
    const ratio = p.entitlementRatio > 0 ? p.entitlementRatio : 1;
    const issueShares = (p.issueSize || 0) / ratio;

    switch (p.type) {
      case 'call':
        item.callCount++;
        item.callIssueQtyShares += issueShares;
        item._callStrikeSum += issueShares * p.strikePrice;
        break;
      case 'put':
        item.putCount++;
        item.putIssueQtyShares += issueShares;
        item._putStrikeSum += issueShares * p.strikePrice;
        break;
      case 'bull':
        item.bullCount++;
        item.bullIssueQtyShares += issueShares;
        item._bullStrikeSum += issueShares * p.strikePrice;
        break;
      case 'bear':
        item.bearCount++;
        item.bearIssueQtyShares += issueShares;
        item._bearStrikeSum += issueShares * p.strikePrice;
        break;
    }
  }

  const results: ListingDateDistributionItem[] = [];
  for (const [date, acc] of map.entries()) {
    results.push({
      date,
      callCount: acc.callCount, putCount: acc.putCount,
      bullCount: acc.bullCount, bearCount: acc.bearCount,
      callIssueQtyShares: acc.callIssueQtyShares,
      putIssueQtyShares: acc.putIssueQtyShares,
      bullIssueQtyShares: acc.bullIssueQtyShares,
      bearIssueQtyShares: acc.bearIssueQtyShares,
      callIssuerWeightedStrike: acc.callIssueQtyShares > 0 ? acc._callStrikeSum / acc.callIssueQtyShares : 0,
      putIssuerWeightedStrike: acc.putIssueQtyShares > 0 ? acc._putStrikeSum / acc.putIssueQtyShares : 0,
      bullIssuerWeightedStrike: acc.bullIssueQtyShares > 0 ? acc._bullStrikeSum / acc.bullIssueQtyShares : 0,
      bearIssuerWeightedStrike: acc.bearIssueQtyShares > 0 ? acc._bearStrikeSum / acc.bearIssueQtyShares : 0,
    });
  }

  return results.sort((a, b) => a.date.localeCompare(b.date));
}

// ========== 汇总指标 ==========

/**
 * 计算汇总指标
 * 包含：数量、街货总值、发行量总值（×价格）、发行总量（份）、街货总量（份）及各项百分比
 */
export function calcSummary(products: DerivativeProduct[]) {
  let activeCbbcCount = 0;
  let activeWarrantCount = 0;
  // 街货总值 = Σ(outstandingQty × lastPrice)
  let cbbcTotalValue = 0;
  let warrantTotalValue = 0;
  // 发行量总值 = Σ(issueSize × lastPrice)
  let cbbcIssueTotalValue = 0;
  let warrantIssueTotalValue = 0;
  // 发行总量（份，不乘价格）= Σ(issueSize)
  let cbbcIssueTotalQty = 0;
  // 窝轮发行总量（换算正股数）= Σ(issueSize / entitlementRatio)
  let warrantIssueTotalQty = 0;
  // 街货总量（份，不乘价格）= Σ(outstandingQty)
  let cbbcStreetTotalQty = 0;
  // 窝轮街货总量（换算正股数）= Σ(outstandingQty / entitlementRatio)
  let warrantStreetTotalQty = 0;

  for (const p of products) {
    const streetValue = p.outstandingQty * (p.lastPrice || 0);
    const issueValue = (p.issueSize || 0) * (p.lastPrice || 0);

    if (p.category === 'cbbc') {
      activeCbbcCount++;
      cbbcTotalValue += streetValue;
      cbbcIssueTotalValue += issueValue;
      cbbcIssueTotalQty += (p.issueSize || 0);
      cbbcStreetTotalQty += p.outstandingQty;
    } else {
      activeWarrantCount++;
      warrantTotalValue += streetValue;
      warrantIssueTotalValue += issueValue;
      // 窝轮：逐只除以行权比例(entitlementRatio)，换算成正股数
      const ratio = p.entitlementRatio > 0 ? p.entitlementRatio : 1;
      warrantIssueTotalQty += (p.issueSize || 0) / ratio;
      warrantStreetTotalQty += p.outstandingQty / ratio;
    }
  }

  return {
    activeCbbcCount,
    activeWarrantCount,
    cbbcTotalValue,
    warrantTotalValue,
    cbbcIssueTotalValue,
    warrantIssueTotalValue,
    // 街货总值占发行量总值百分比
    cbbcStreetValuePct: cbbcIssueTotalValue > 0 ? (cbbcTotalValue / cbbcIssueTotalValue) * 100 : 0,
    warrantStreetValuePct: warrantIssueTotalValue > 0 ? (warrantTotalValue / warrantIssueTotalValue) * 100 : 0,
    cbbcIssueTotalQty,
    warrantIssueTotalQty,
    cbbcStreetTotalQty,
    warrantStreetTotalQty,
    // 街货总量占发行总量百分比
    cbbcStreetQtyPct: cbbcIssueTotalQty > 0 ? (cbbcStreetTotalQty / cbbcIssueTotalQty) * 100 : 0,
    warrantStreetQtyPct: warrantIssueTotalQty > 0 ? (warrantStreetTotalQty / warrantIssueTotalQty) * 100 : 0,
  };
}
