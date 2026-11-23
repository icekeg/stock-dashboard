## 为什么

当前牛熊证到期分布图仅有 4 个合并系列（CBBC 数量/街货总值/街货总量/加权行权价），牛证与熊证的数据混在一起，投资者无法直观区分牛证与熊证在各到期日的力量分布差异。窝轮图已经按认购/认沽拆分为 8 个独立系列（购轮 4 + 沽轮 4），牛熊证图应保持对称的拆分粒度，提供一致的分析体验。

## 变更内容

1. 将 CBBC 到期分布图从 4 个合并系列拆分为 8 个独立系列：
   - CBBC 数量柱图 → **牛证数量柱图** + **熊证数量柱图**（堆叠）
   - CBBC 街货总值折线 → **牛证街货总值折线** + **熊证街货总值折线**（点划线）
   - CBBC 街货总量实线 → **牛证街货(正股数)实线** + **熊证街货(正股数)实线**
   - CBBC 加权行权价虚线 → **牛证加权行权价虚线** + **熊证加权行权价虚线**
2. 在 `ExpiryDistributionItem` 类型中新增牛/熊拆分字段
3. 在 `calcExpiryDistribution` 分析函数中按 bull/bear 分别累加统计
4. CBBC 图下方 checkbox 面板从 4 项扩展为 8 项
5. CBBC 图 Y 轴街货量标注从"街货总量(份)"改为"街货(正股数)"以与牛/熊各自 ÷ 行权比例一致
6. 调整 CBBC 图高度比例以容纳 8 个系列（与窝轮图对称，约 50:50）

## 功能 (Capabilities)

### 新增功能

（无）

### 修改功能

- `dashboard-ui`: 到期分布折线图需求中的"牛熊证图系列构成"场景需要更新为 8 个拆分系列；checkbox 控制面板从 4 项扩展为 8 项；两图高度比例调整为对称
- `market-analytics`: 到期分布统计需要新增牛/熊拆分字段的计算逻辑

## 影响

- **类型定义**：`shared/types.ts` — `ExpiryDistributionItem` 新增 8 个牛/熊拆分字段
- **分析引擎**：`client/src/utils/analytics.ts` — `calcExpiryDistribution` 增加 bull/bear 分支累加
- **CBBC 图组件**：`client/src/components/charts/ExpiryDistributionCBBC.tsx` — 从 4 系列扩展为 8 系列
- **共享常量**：`client/src/components/charts/expiryDistribution.shared.ts` — 可能需要增加牛/熊配色常量
- **容器组件**：`client/src/components/charts/ExpiryDistribution.tsx` — 高度比例调整
