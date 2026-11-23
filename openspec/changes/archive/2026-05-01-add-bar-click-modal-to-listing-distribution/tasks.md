# 任务清单

## 变更: add-bar-click-modal-to-listing-distribution

---

## 1. 窝轮发行统计图改造

- [x] 1.1 `ListingDistributionWarrant.tsx` 新增 `products?: DerivativeProduct[]` prop
- [x] 1.2 新增 modal 状态（modalOpen, modalTitle, modalProducts, modalCategory）
- [x] 1.3 ECharts init 后绑定 click 事件，仅响应"认购证数量"和"认沽证数量"柱子
- [x] 1.4 click 事件中按 `listingDate === date && type === targetType` 筛选产品
- [x] 1.5 return 中添加 `ProductDetailModal` 组件

## 2. 牛熊证发行统计图改造

- [x] 2.1 `ListingDistributionCBBC.tsx` 新增 `products?: DerivativeProduct[]` prop
- [x] 2.2 新增 modal 状态
- [x] 2.3 ECharts init 后绑定 click 事件，仅响应"牛证数量"和"熊证数量"柱子
- [x] 2.4 click 事件中按 `listingDate === date && type === targetType` 筛选产品
- [x] 2.5 return 中添加 `ProductDetailModal` 组件

## 3. 数据透传

- [x] 3.1 `ListingDistribution.tsx` 容器组件新增 `products` prop 并透传给两个子组件
- [x] 3.2 `App.tsx` 向 `ListingDistribution` 传入 `products={chartProducts}`

## 4. 回归验证

- [x] 4.1 点击窝轮发行统计图认购证柱子弹出仅含认购证的列表
- [x] 4.2 点击窝轮发行统计图认沽证柱子弹出仅含认沽证的列表
- [x] 4.3 点击牛熊证发行统计图牛证柱子弹出仅含牛证的列表
- [x] 4.4 点击牛熊证发行统计图熊证柱子弹出仅含熊证的列表
- [x] 4.5 弹框关闭正常，点击曲线不触发弹框
- [x] 4.6 到期分布图的柱子弹框功能不受影响
