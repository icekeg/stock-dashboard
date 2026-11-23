## 1. 类型层变更

- [x] 1.1 在 `shared/types.ts` 的 `ExpiryDistributionItem` 接口中新增 `callWarrantCount`、`putWarrantCount`、`callStreetQtyShares`、`putStreetQtyShares` 四个数值字段

## 2. 分析逻辑层变更

- [x] 2.1 在 `client/src/utils/analytics.ts` 的 `calcExpiryDistribution` 函数中，对 `category === 'warrant'` 分支按 `p.type === 'call'` / `'put'` 分别累加到新字段，同时保留原有 `warrantCount` 和 `warrantStreetQtyShares` 合计值

## 3. 图表组件层变更

- [x] 3.1 在 `ExpiryDistribution.tsx` 的 `SERIES_META` 中，将 `warrantCount` 替换为 `callWarrantCount`（橙色 #f97316）和 `putWarrantCount`（紫色 #8b5cf6）两个柱图系列
- [x] 3.2 在 `SERIES_META` 中，将 `warrantStreetQty` 替换为 `callStreetQty`（浅橙 #fb923c）和 `putStreetQty`（浅紫 #a78bfa）两个折线系列
- [x] 3.3 更新 ECharts series 配置：认购证/认沽证柱图使用 `stack: 'count'` 堆叠，认购在下认沽在上；购轮/沽轮街货曲线分别映射到 yAxis[2]
- [x] 3.4 更新 `visibility` 初始状态和 checkbox 控制面板，从 8 个系列增至 10 个
