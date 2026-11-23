# Proposal: strike-callprice-bar-click-product-detail-modal

## 为什么

当前只有到期分布曲线表的数量柱子支持点击弹出产品明细列表弹框，但行权价分布表和回收价分布表的数量柱子不支持点击交互。用户在分析行权价集中度或回收价分布时，无法直接查看某个价格区间内具体包含哪些产品，需要手动对照筛选，体验不佳。

## 变更内容

1. **行权价分布表 — 认购证/认沽证柱子点击弹框**：点击行权价分布图中的认购证数量柱子或认沽证数量柱子，弹出模态弹框，仅展示该行权价区间对应类型的窝轮产品列表，字段与到期分布弹框一致（11 列：DW Code、Listing、Maturity、Strike Price、Entitlement Ratio、Total Issue Size、街货正股数、O/S (%)、Delta (%)、Implied Volatility、Closing Price）
2. **行权价分布表 — 牛证/熊证柱子点击弹框**：点击行权价分布图中的牛证数量柱子或熊证数量柱子，弹出模态弹框，仅展示该行权价区间对应类型的 CBBC 产品列表，字段与到期分布弹框一致（10 列：CBBC Code、Listing、Maturity、Strike Price、Call Price、Entitlement Ratio、Total Issue Size、街货正股数、O/S (%)、Closing Price）
3. **回收价分布表 — 牛证/熊证柱子点击弹框**：点击回收价分布图中的牛证数量柱子或熊证数量柱子，弹出模态弹框，仅展示该回收价区间对应类型的 CBBC 产品列表，字段与上述 CBBC 弹框一致
4. **六种柱子独立触发**：认购证、认沽证（行权价分布）和牛证、熊证（行权价分布 + 回收价分布）各自独立响应点击事件
5. **复用已有 ProductDetailModal**：弹框组件、模态遮罩、交互行为完全复用已实现的 `ProductDetailModal`

## 功能 (Capabilities)

### 新增功能
无

### 修改功能
- `dashboard-ui`: 修改"行权价分布曲线图"需求（新增 4 种柱子点击弹框场景）；修改"回收价分布曲线图"需求（新增 2 种柱子点击弹框场景）

## 影响

- **涉及组件**：`StrikePriceDistribution.tsx`（行权价分布）、`CallPriceDistribution.tsx`（回收价分布）
- **数据透传**：两个组件 Props 需新增 `products: DerivativeProduct[]`，App.tsx 透传 `filteredProducts`
- **复用**：`ProductDetailModal` 组件无需修改，直接复用
- **不影响**：到期分布图（已有弹框）、饼图、汇总卡片、筛选面板
