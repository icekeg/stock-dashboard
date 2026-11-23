# Tasks: strike-callprice-bar-click-product-detail-modal

## 1. 行权价分布图：数据透传 + 柱子点击
- [x] 1.1 StrikePriceDistribution.tsx Props 新增 `products?: DerivativeProduct[]`
- [x] 1.2 新增弹框状态（modalOpen、modalTitle、modalProducts、modalCategory）
- [x] 1.3 ECharts init 后绑定 `chart.on('click')` 事件，按 seriesName 区分四种类型（认购轮/认沽轮/牛证/熊证）
- [x] 1.4 click handler 通过 dataIndex 获取 bin 的 rangeMin/rangeMax，过滤 products 中 strikePrice 落在该区间且类型匹配的产品
- [x] 1.5 return 中添加 `<ProductDetailModal>` 组件，category 根据类型动态设置

## 2. 回收价分布图：数据透传 + 柱子点击
- [x] 2.1 CallPriceDistribution.tsx Props 新增 `products?: DerivativeProduct[]`
- [x] 2.2 新增弹框状态（modalOpen、modalTitle、modalProducts）
- [x] 2.3 ECharts init 后绑定 `chart.on('click')` 事件，按 seriesName 区分两种类型（牛证/熊证）
- [x] 2.4 click handler 通过 dataIndex 获取 bin 的 rangeMin/rangeMax，过滤 products 中 callPrice 落在该区间且类型匹配的 CBBC 产品
- [x] 2.5 return 中添加 `<ProductDetailModal>` 组件，category 固定为 "cbbc"

## 3. App.tsx 数据透传
- [x] 3.1 StrikePriceDistribution 组件传入 `products={filteredProducts}`
- [x] 3.2 CallPriceDistribution 组件传入 `products={filteredProducts}`

## 4. 回归验证
- [x] 4.1 点击行权价分布图认购轮柱子弹出仅含认购证的列表
- [x] 4.2 点击行权价分布图认沽轮柱子弹出仅含认沽证的列表
- [x] 4.3 点击行权价分布图牛证柱子弹出仅含牛证的列表
- [x] 4.4 点击行权价分布图熊证柱子弹出仅含熊证的列表
- [x] 4.5 点击回收价分布图牛证柱子弹出仅含牛证的列表（含收回价列）
- [x] 4.6 点击回收价分布图熊证柱子弹出仅含熊证的列表
- [x] 4.7 弹框打开时遮罩覆盖全页，点击 ❌ 或遮罩关闭
- [x] 4.8 到期分布图的柱子点击弹框功能不受影响
