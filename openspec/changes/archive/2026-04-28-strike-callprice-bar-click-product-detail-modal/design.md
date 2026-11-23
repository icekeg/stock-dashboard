# Design: strike-callprice-bar-click-product-detail-modal

## 技术决策

### D1：数据透传方案

**选择：** `StrikePriceDistribution` 和 `CallPriceDistribution` 两个组件 Props 各新增 `products?: DerivativeProduct[]`，App.tsx 透传 `filteredProducts`。

**理由：** 与到期分布图的实现模式完全一致。`filteredProducts` 已在 App.tsx 中可用，无需额外数据获取。

### D2：行权价区间匹配逻辑

**选择：** 柱子 click handler 中通过 `params.name`（X 轴 label，即行权价区间标签如 "100-110"）匹配产品。解析区间范围的上下界，过滤 `products` 中 `strikePrice` 落在该区间内的产品。

**实现要点：**
- 区间标签格式为 `"{min}-{max}"`，解析为数值范围
- 按 `seriesName` 区分产品类型（"牛证"/"熊证"/"认购轮"/"认沽轮"）
- 过滤条件：`product.strikePrice >= min && product.strikePrice < max && product.type === targetType`

### D3：回收价区间匹配逻辑

**选择：** 与行权价类似，通过 `params.name`（回收价区间标签）匹配。过滤 `products` 中 `callPrice` 落在该区间内的 CBBC 产品。

**实现要点：**
- 回收价分布仅含 CBBC 产品（牛证/熊证）
- 过滤条件：`product.callPrice >= min && product.callPrice < max && product.type === targetType`

### D4：完全复用 ProductDetailModal

**选择：** 不修改 `ProductDetailModal` 组件，直接复用。弹框的列配置（窝轮 11 列 / CBBC 10 列）、模态遮罩、关闭交互完全复用已有实现。

**理由：** 弹框展示的字段与到期分布弹框完全一致，`category` prop 控制列配置即可。

### D5：区间标签解析策略

**选择：** 使用正则表达式 `/^([\d.]+)\s*[-–]\s*([\d.]+)$/` 解析区间标签的上下界。如果解析失败（非标准格式），不弹框。

**理由：** 行权价和回收价的区间标签由 `analytics.ts` 中的分组函数生成，格式可控。
