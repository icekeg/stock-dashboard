## 1. 类型定义变更

- [x] 1.1 修改 `shared/types.ts` — `ExpiryDistributionItem` 接口：移除 `warrantValue` 字段，新增 `callWarrantValue`（购轮街货总值）和 `putWarrantValue`（沽轮街货总值）字段

## 2. 计算逻辑变更

- [x] 2.1 修改 `client/src/utils/analytics.ts` — `calcExpiryDistribution()` 函数：初始化对象中移除 `warrantValue`，新增 `callWarrantValue: 0` 和 `putWarrantValue: 0`；窝轮分支中按 `p.type === 'call'/'put'` 分别累加到对应字段；`totalValue` 计算保持不变（cbbcValue + callWarrantValue + putWarrantValue）

## 3. 图表组件变更

- [x] 3.1 修改 `client/src/components/charts/ExpiryDistribution.tsx` — `SERIES_META` 数组：移除 `warrantValue`（窝轮街货总值）条目，新增 `callWarrantValue`（购轮街货总值，#fb923c，line）和 `putWarrantValue`（沽轮街货总值，#a78bfa，line）两个条目；注释中系列数从 11 更新为 12
- [x] 3.2 修改 `ExpiryDistribution.tsx` — `series` 配置：移除"窝轮街货总值"系列，新增"购轮街货总值"和"沽轮街货总值"两个折线系列，均绑定 yAxis[1]
