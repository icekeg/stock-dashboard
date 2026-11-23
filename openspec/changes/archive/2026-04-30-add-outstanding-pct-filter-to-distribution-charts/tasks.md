# Tasks: add-outstanding-pct-filter-to-distribution-charts

## 1. 街货率过滤控件组件
- [x] 1.1 新建 `client/src/components/filters/OutstandingPctFilter.tsx`
- [x] 1.2 Props: `min: number`、`max: number`、`onRangeChange: (min: number, max: number) => void`
- [x] 1.3 渲染"街货率"标签 + 最小值输入框(%) + "至" + 最大值输入框(%)，深色主题
- [x] 1.4 输入约束：type=number, step=1, range 0-100, min ≤ max

## 2. App.tsx 集成：状态管理 + 二次过滤
- [x] 2.1 新增状态 `osPctMin: number`（默认 0）、`osPctMax: number`（默认 100）
- [x] 2.2 新增 `chartProducts = useMemo(() => filteredProducts.filter(outstandingPct in [min,max]), [filteredProducts, osPctMin, osPctMax])`
- [x] 2.3 新增 `chartAnalytics = useMemo(() => { ...analytics, expiryDistribution/callPriceDistribution/strikePriceDistribution 用 chartProducts 重算 })` — 仅当 osPctMin≠0 或 osPctMax≠100 时重算，否则复用原始 analytics
- [x] 2.4 ExpiryDistribution 的 data 改为 `chartAnalytics.expiryDistribution`，products 改为 `chartProducts`
- [x] 2.5 CallPriceDistribution 的 data 改为 `chartAnalytics.callPriceDistribution`，products 改为 `chartProducts`
- [x] 2.6 StrikePriceDistribution 的 data 改为 `chartAnalytics.strikePriceDistribution`，products 改为 `chartProducts`
- [x] 2.7 在图表区域前放置 `OutstandingPctFilter` 组件

## 3. 回归验证
- [x] 3.1 默认 0%-100% 时四张图表与变更前完全一致
- [x] 3.2 设置 10%-80% 后四张图表仅统计街货率在此区间的产品
- [x] 3.3 柱子弹框展示的产品也满足街货率过滤
- [x] 3.4 汇总卡片和饼图不受街货率过滤影响
- [x] 3.5 修改区间后图表实时联动更新
- [x] 3.6 输入约束：min 不能大于 max，值范围 0-100
