## 1. 数据模型扩展

- [x] 1.1 在 `shared/types.ts` 的 `DerivativeProduct` 中新增 `delta?: number`（对冲值百分比）和 `impliedVolatility?: number`（引伸波幅百分比）可选字段

## 2. CSV 解析器扩展

- [x] 2.1 在 `server/src/services/csvParser.ts` 的 `parseWarrantCSV` 中通过 `findColumnIndex` 查找 `'delta'`、`'delta (%)'` 列和 `'implied volatility'`、`'iv'` 列
- [x] 2.2 在窝轮产品构造中解析并赋值 `delta` 和 `impliedVolatility`（parseNumber），列不存在时为 `undefined`

## 3. 产品明细弹框组件

- [x] 3.1 创建 `client/src/components/modals/ProductDetailModal.tsx`：接收 `open`、`onClose`、`title`、`products: DerivativeProduct[]`、`category: 'warrant' | 'cbbc'` props
- [x] 3.2 使用 React Portal 渲染到 `document.body`，模态遮罩 `fixed inset-0 z-50 bg-black/50`
- [x] 3.3 窝轮列配置（11 列）：DW Code、Listing、Maturity、Strike Price、Entitlement Ratio、Total Issue Size、街货正股数（实时计算 outstandingQty ÷ entitlementRatio）、O/S (%)、Delta (%)、Implied Volatility、Closing Price
- [x] 3.4 CBBC 列配置（10 列）：CBBC Code、Listing、Maturity、Strike Price、Call Price、Entitlement Ratio、Total Issue Size、街货正股数（实时计算 outstandingQty ÷ entitlementRatio）、O/S (%)、Closing Price
- [x] 3.5 弹框右上角 ❌ 关闭按钮 + 点击遮罩关闭 + `max-height: 80vh` 内表格可滚动
- [x] 3.6 空数据展示"暂无数据"提示
- [x] 3.7 深色主题样式（与看板 dark mode 一致）

## 4. 数据透传

- [x] 4.1 修改 `ExpiryDistribution.tsx` 容器 Props 新增 `products: DerivativeProduct[]`，透传给两个子组件
- [x] 4.2 修改 `ExpiryDistributionWarrant.tsx` Props 新增 `products: DerivativeProduct[]`
- [x] 4.3 修改 `ExpiryDistributionCBBC.tsx` Props 新增 `products: DerivativeProduct[]`
- [x] 4.4 在 Dashboard 页面调用 `ExpiryDistribution` 时传入筛选后的原始产品数组

## 5. 窝轮图柱子点击事件

- [x] 5.1 在 `ExpiryDistributionWarrant.tsx` 中绑定 ECharts click 事件，分别监听"认购证数量"和"认沽证数量"系列的 click
- [x] 5.2 handler 中从 `params.name`（到期日/月份）和 `params.seriesName` 推导 `maturityDate` 和 `type`（call/put），过滤 products
- [x] 5.3 管理弹框状态（open/title/filteredProducts/category），打开 `ProductDetailModal`

## 6. 牛熊证图柱子点击事件

- [x] 6.1 在 `ExpiryDistributionCBBC.tsx` 中绑定 ECharts click 事件，分别监听"牛证数量"和"熊证数量"系列的 click
- [x] 6.2 handler 中从 `params.name` 和 `params.seriesName` 推导 `maturityDate` 和 `type`（bull/bear），过滤 products
- [x] 6.3 管理弹框状态，打开 `ProductDetailModal`

## 7. 回归验证

- [x] 7.1 点击认购证柱子弹出仅含认购证的列表，11 列完整展示
- [x] 7.2 点击认沽证柱子弹出仅含认沽证的列表
- [x] 7.3 点击牛证柱子弹出仅含牛证的列表，10 列完整展示（含收回价）
- [x] 7.4 点击熊证柱子弹出仅含熊证的列表
- [x] 7.5 弹框打开时遮罩覆盖全页，无法操作背景元素
- [x] 7.6 点击 ❌ 或遮罩空白区域关闭弹框，页面恢复正常交互
- [x] 7.7 按月聚合模式下点击柱子弹出该月份所有匹配产品
- [x] 7.8 折线/虚线/点划线数据点点击不触发弹框
- [x] 7.9 弹框内产品较多时表格可垂直滚动
- [x] 7.10 delta 和 impliedVolatility 字段在窝轮弹框中正确展示（有值/无值均正常）
