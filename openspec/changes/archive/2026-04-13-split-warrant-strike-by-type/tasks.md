## 1. 类型层变更

- [x] 1.1 在 `shared/types.ts` 的 `ExpiryDistributionItem` 接口中新增 `callWarrantWeightedStrike`、`putWarrantWeightedStrike` 两个数值字段

## 2. 分析逻辑层变更

- [x] 2.1 在 `client/src/utils/analytics.ts` 的 `calcExpiryDistribution` 函数中，新增 `_callStrikeSum` 和 `_putStrikeSum` 临时累加字段，在 `category === 'warrant'` 分支的 `call`/`put` 子分支中分别累加 `shares * strikePrice`，二次遍历时分别计算 `callWarrantWeightedStrike` 和 `putWarrantWeightedStrike`

## 3. 图表组件层变更

- [x] 3.1 在 `ExpiryDistribution.tsx` 的 `SERIES_META` 中，将 `warrantWeightedStrike` 替换为 `callWarrantWeightedStrike`（琥珀色 #f59e0b）和 `putWarrantWeightedStrike`（浅紫 #c084fc）两个虚线系列
- [x] 3.2 更新 ECharts series 配置：购轮/沽轮加权行权价使用虚线样式，均映射到 yAxis[3]（价格轴）
- [x] 3.3 更新 `visibility` 初始状态和 checkbox 控制面板，从 10 个系列增至 11 个
