# Design: add-outstanding-pct-filter-to-distribution-charts

## 技术决策

### D1：过滤控件位置与 UI

**选择：** 在四张分布图表的上方（到期分布曲线区域的顶部）新增一个独立的街货率过滤条，包含两个数字输入框（最小值%和最大值%）。该过滤条作为共享控件，同时作用于窝轮到期分布、牛熊证到期分布、回收价分布、行权价分布四张图。

**实现要点：**
- 新建 `OutstandingPctFilter` 组件，Props 包含 `min: number`、`max: number`、`onRangeChange: (min, max) => void`
- 默认值：min=0, max=100（即不过滤）
- 输入框类型为 `number`，步进 1，范围 0-100
- 放置在 App.tsx 中图表区域的最前面（汇总卡片和筛选面板之后、饼图之前，或到期分布曲线上方）

### D2：过滤层次——应用于 filteredProducts 的二次过滤

**选择：** 不修改全局 `FilterCriteria` 和 `filterProducts()` 函数，而是在 App.tsx 中对 `filteredProducts` 进行二次过滤，生成 `chartProducts`（仅传给分布图表和分析函数）。

**理由：**
- 街货率过滤仅影响分布图表，不影响汇总卡片和饼图
- 汇总卡片和饼图仍使用完整的 `filteredProducts`
- 分布图表和柱子弹框使用 `chartProducts`

**实现：**
```typescript
const chartProducts = useMemo(() => {
  if (osPctMin === 0 && osPctMax === 100) return filteredProducts;
  return filteredProducts.filter(p => p.outstandingPct >= osPctMin && p.outstandingPct <= osPctMax);
}, [filteredProducts, osPctMin, osPctMax]);
```

### D3：analytics 函数无需修改

**选择：** 分析函数（`calcExpiryDistribution`、`calcCallPriceDistribution`、`calcStrikePriceDistribution`）的入参不变，仍然接收 `DerivativeProduct[]`。过滤在调用前完成（传入 `chartProducts` 而非 `filteredProducts`）。

**理由：** 保持分析函数纯净，不引入额外过滤参数。过滤责任在调用层。

### D4：四张图表组件的 products prop 同步更新

**选择：** App.tsx 传给 `ExpiryDistribution`、`CallPriceDistribution`、`StrikePriceDistribution` 的 `products` prop 也改为 `chartProducts`，确保柱子弹框展示的也是过滤后的产品。

### D5：useDerivativesData hook 中的 analytics 计算

**选择：** 将 analytics 计算从 hook 中移出到 App.tsx 层（或新增参数），使得分布统计可以使用 `chartProducts`，而汇总和饼图继续使用 `filteredProducts`。

**实际实现方案：** 在 App.tsx 中对 `analytics` 对象进行部分覆盖——仅重新计算分布相关的字段（expiryDistribution、callPriceDistribution、strikePriceDistribution），保留汇总和饼图字段。

```typescript
const chartAnalytics = useMemo(() => {
  if (!analytics || (osPctMin === 0 && osPctMax === 100)) return analytics;
  return {
    ...analytics,
    expiryDistribution: calcExpiryDistribution(chartProducts),
    callPriceDistribution: calcCallPriceDistribution(chartProducts),
    strikePriceDistribution: calcStrikePriceDistribution(chartProducts),
  };
}, [analytics, chartProducts, osPctMin, osPctMax]);
```
