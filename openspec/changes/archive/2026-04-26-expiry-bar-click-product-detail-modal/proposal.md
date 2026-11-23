## 为什么

当前到期分布曲线图的柱子仅展示汇总数量，投资者无法深入查看某个到期日下具体有哪些产品。需要提供"点击柱子 → 弹出产品明细列表"的下钻能力，让用户快速定位到具体的窝轮或牛熊证产品。

## 变更内容

1. **认购证数量柱子点击弹框**：点击窝轮图中的**认购证数量柱子**，弹出模态弹框，仅展示该到期日的**认购证**产品列表，字段包括：窝轮代码（DW Code）、上市日（Listing）、到期日（Maturity）、行使价（Strike Price）、换股比率（Entitlement Ratio）、发行总量（Total Issue Size）、街货正股数（街货量等价正股数 = outstandingQty ÷ entitlementRatio）、街货百分比（O/S (%)）、对冲值（Delta (%)）、引伸波幅（Implied Volatility）、收盘价（Closing Price）
2. **认沽证数量柱子点击弹框**：点击窝轮图中的**认沽证数量柱子**，弹出模态弹框，仅展示该到期日的**认沽证**产品列表，字段与认购证弹框一致
3. **牛证数量柱子点击弹框**：点击牛熊证图中的**牛证数量柱子**，弹出模态弹框，仅展示该到期日的**牛证**产品列表，字段包括：牛熊证代码（CBBC Code）、上市日（Listing）、到期日（Maturity）、行使价（Strike Price）、收回价（Call Price）、换股比率（Entitlement Ratio）、发行总量（Total Issue Size）、街货正股数（街货量等价正股数 = outstandingQty ÷ entitlementRatio）、街货百分比（O/S (%)）、收盘价（Closing Price）
4. **熊证数量柱子点击弹框**：点击牛熊证图中的**熊证数量柱子**，弹出模态弹框，仅展示该到期日的**熊证**产品列表，字段与牛证弹框一致
5. **四种柱子独立触发**：认购证、认沽证、牛证、熊证的数量柱子各自独立响应点击事件，弹出各自类型对应的产品列表，不会混合展示其他类型的产品
6. **模态弹框交互行为**：弹框显示在所有页面元素之上（模态遮罩），禁止与弹框外部元素交互；点击右上角 ❌ 按钮或点击遮罩层空白区域关闭弹框
7. **数据源扩展**：`DerivativeProduct` 类型新增 `delta`（对冲值）和 `impliedVolatility`（引伸波幅）可选字段；CSV 解析器提取这两个字段（HKEX Warrant CSV 中存在但当前未解析）；CBBC 产品无此二字段

## 功能 (Capabilities)

### 新增功能

（无）

### 修改功能

- `dashboard-ui`: 到期分布折线图需求新增"柱子点击弹出产品明细列表弹框"场景（窝轮图和牛熊证图各自的柱子点击行为、弹框内容、模态交互规则）
- `hkex-data-fetcher`: 数据模型新增 `delta` 和 `impliedVolatility` 字段，CSV 解析器需提取窝轮 CSV 中的 Delta 和 Implied Volatility 列

## 影响

- **类型定义**：`shared/types.ts` — `DerivativeProduct` 新增 `delta?: number` 和 `impliedVolatility?: number` 可选字段
- **CSV 解析器**：`server/src/services/csvParser.ts` — `parseWarrantCSV` 新增 Delta 和 Implied Volatility 列解析
- **窝轮图组件**：`client/src/components/charts/ExpiryDistributionWarrant.tsx` — 柱子 ECharts click 事件绑定
- **牛熊证图组件**：`client/src/components/charts/ExpiryDistributionCBBC.tsx` — 柱子 ECharts click 事件绑定
- **新增组件**：产品明细列表模态弹框组件（含表格、关闭按钮、遮罩层）
- **数据流**：需要将筛选后的原始产品列表（`DerivativeProduct[]`）传递到子图组件，用于按到期日+类型筛选弹框数据
