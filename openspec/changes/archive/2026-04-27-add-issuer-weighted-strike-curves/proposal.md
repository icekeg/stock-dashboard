## 为什么

当前到期分布曲线中的加权行权价（购轮/沽轮/牛证/熊证）均按街货量正股数加权，反映的是市场持仓视角的行权价重心。但券商发行量视角的行权价重心同样重要——它反映发行商对市场的判断。需要新增"券商加权行权价"曲线（按发行量正股数加权）与现有街货加权行权价形成对比，帮助投资者发现街货与发行量之间的行权价偏差。

## 变更内容

1. **窝轮图新增 2 条曲线**：购轮券商加权行权价（= Σ(认购证发行量正股数 × strikePrice) / Σ(认购证发行量正股数)，其中发行量正股数 = issueSize ÷ entitlementRatio）、沽轮券商加权行权价（同理用认沽证发行量正股数加权）
2. **牛熊证图新增 2 条曲线**：牛证券商加权行权价（= Σ(牛证发行量正股数 × strikePrice) / Σ(牛证发行量正股数)）、熊证券商加权行权价（同理用熊证发行量正股数加权）
3. 在 `ExpiryDistributionItem` 类型中新增 4 个字段
4. 在 `calcExpiryDistribution` 分析函数中新增发行量正股数累加和券商加权行权价计算
5. 两图 SERIES_META 各新增 2 项，checkbox 面板随之扩展
6. 新曲线使用虚线样式（与现有加权行权价一致），颜色区分

## 功能 (Capabilities)

### 新增功能

（无）

### 修改功能

- `dashboard-ui`: 到期分布折线图需求新增 4 条"券商加权行权价"虚线系列及其 checkbox 控制
- `market-analytics`: 到期分布聚合指标新增 4 个券商加权行权价字段的计算逻辑

## 影响

- **类型定义**：`shared/types.ts` — `ExpiryDistributionItem` 新增 `callIssuerWeightedStrike`、`putIssuerWeightedStrike`、`bullIssuerWeightedStrike`、`bearIssuerWeightedStrike` 4 个字段
- **分析引擎**：`client/src/utils/analytics.ts` — `calcExpiryDistribution` 新增发行量正股数临时累加和券商加权行权价计算
- **窝轮图组件**：`ExpiryDistributionWarrant.tsx` — SERIES_META 新增 2 项，ECharts series 新增 2 条虚线
- **牛熊证图组件**：`ExpiryDistributionCBBC.tsx` — SERIES_META 新增 2 项，ECharts series 新增 2 条虚线
