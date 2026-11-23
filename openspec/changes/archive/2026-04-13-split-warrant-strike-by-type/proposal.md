## 为什么

当前到期分布图中的"窝轮加权行权价"曲线将认购证与认沽证合并计算加权平均行权价，投资者无法直观对比认购证与认沽证各自的加权行权价走势，难以精确判断不同方向窝轮的行权价分布特征。拆分展示购轮/沽轮加权行权价可进一步提升分析看板的精细度和实用价值。

## 变更内容

1. **拆分窝轮加权行权价曲线**：将现有的"窝轮加权行权价"单条虚线曲线拆分为"购轮加权行权价"和"沽轮加权行权价"两条独立虚线曲线
2. **购轮加权行权价**仅计算认购证部分：Σ(认购证正股数 × strikePrice) / Σ(认购证正股数)
3. **沽轮加权行权价**仅计算认沽证部分：Σ(认沽证正股数 × strikePrice) / Σ(认沽证正股数)
4. **新增数据字段**：在 `ExpiryDistributionItem` 中新增 `callWarrantWeightedStrike`、`putWarrantWeightedStrike` 两个字段，原有 `warrantWeightedStrike` 保留（向后兼容）
5. **图表控制面板更新**：底部 checkbox 中"窝轮加权行权价"拆分为"购轮加权行权价"和"沽轮加权行权价"两个控制项

## 功能 (Capabilities)

### 新增功能

（无新增功能模块，本次变更在现有功能模块范围内进行修改）

### 修改功能

- `market-analytics`: 到期分布聚合指标需按认购/认沽分别计算加权行权价，新增 `callWarrantWeightedStrike`、`putWarrantWeightedStrike` 字段
- `dashboard-ui`: 到期分布图的"窝轮加权行权价"曲线拆分为"购轮加权行权价"与"沽轮加权行权价"两条虚线曲线，底部 checkbox 控制面板相应更新（从 10 → 11 个系列）

## 影响

- **共享类型**：`shared/types.ts` — `ExpiryDistributionItem` 接口新增 2 个可选字段
- **分析逻辑**：`client/src/utils/analytics.ts` — `calcExpiryDistribution` 函数需按 call/put 分别累加 strikeSum 并计算各自加权行权价
- **图表组件**：`client/src/components/charts/ExpiryDistribution.tsx` — ECharts 配置需增加拆分虚线系列，checkbox 控制面板更新（从 10 增至 11 个）
- **无破坏性变更**：不影响 API 接口、后端数据获取逻辑、筛选功能
