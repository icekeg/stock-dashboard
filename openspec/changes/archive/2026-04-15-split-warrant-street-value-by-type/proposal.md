## 为什么

当前到期分布曲线图中，"窝轮街货总值"（`warrantStreetValue`）是将认购证和认沽证合并在一起的单一曲线。这使投资者无法直观判断某个到期日上认购证与认沽证各自的资金分布情况。上一个变更（split-warrant-strike-by-type）已将窝轮街货(正股数)和加权行权价成功拆分为购轮/沽轮两条曲线，街货总值曲线应保持一致的拆分粒度，方便对比多空资金流向。

## 变更内容

1. **移除** 到期分布折线图中的"窝轮街货总值"（`warrantStreetValue`）合并曲线
2. **新增** "购轮街货总值"曲线 — 仅统计认购证(call)的 Σ(outstandingQty × lastPrice)
3. **新增** "沽轮街货总值"曲线 — 仅统计认沽证(put)的 Σ(outstandingQty × lastPrice)
4. **更新** tooltip、checkbox 面板中将"窝轮街货总值"替换为"购轮街货总值"和"沽轮街货总值"

## 功能 (Capabilities)

### 新增功能

（无新增功能模块）

### 修改功能

- `market-analytics`: 到期分布总值统计需求需按认购证/认沽证分别计算街货总值，新增 `callWarrantStreetValue` 和 `putWarrantStreetValue` 字段，移除合并的 `warrantStreetValue` 字段
- `dashboard-ui`: 到期分布折线图需将"窝轮街货总值"单一曲线替换为"购轮街货总值"和"沽轮街货总值"两条独立曲线，更新 tooltip、checkbox 面板对应项

## 影响

- **后端计算逻辑**：`market-analytics` 的到期分布总值统计函数需按 call/put 拆分计算
- **前端图表**：到期分布折线图的系列配置、颜色方案、Y 轴绑定、tooltip 格式、底部 checkbox 面板均需更新
- **数据接口**：返回的到期分布数据结构中 `warrantStreetValue` 被 `callWarrantStreetValue` + `putWarrantStreetValue` 替代（**BREAKING**：移除 `warrantStreetValue` 字段）
