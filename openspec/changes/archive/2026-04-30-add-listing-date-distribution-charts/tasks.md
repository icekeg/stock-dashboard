# Tasks: add-listing-date-distribution-charts

## 1. 数据模型：types.ts
- [x] 1.1 新增 `ListingDateDistributionItem` 接口（date + 12 个统计字段）
- [x] 1.2 `AnalyticsResult` 新增 `listingDateDistribution: ListingDateDistributionItem[]` 字段

## 2. 分析引擎：analytics.ts
- [x] 2.1 新增 `calcListingDateDistribution(products)` 函数，按 listingDate 分组
- [x] 2.2 统计各类型数量、发行正股数(issueSize/entitlementRatio)、券商加权行权价
- [x] 2.3 在 useDerivativesData hook 的 analytics 计算中调用新函数

## 3. 窝轮发行统计图组件
- [x] 3.1 新建 `client/src/components/charts/ListingDistributionWarrant.tsx`
- [x] 3.2 6 系列：购轮数量柱图 + 沽轮数量柱图（堆叠）+ 购轮发行正股数实线 + 沽轮发行正股数实线 + 购轮券商行权价虚线 + 沽轮券商行权价虚线
- [x] 3.3 三轴布局（数量 / 正股数 / 行权价）
- [x] 3.4 底部 6 项 checkbox 控制面板 + visibility 状态
- [x] 3.5 空数据展示"暂无窝轮发行数据"

## 4. 牛熊证发行统计图组件
- [x] 4.1 新建 `client/src/components/charts/ListingDistributionCBBC.tsx`
- [x] 4.2 6 系列：牛证数量柱图 + 熊证数量柱图（堆叠）+ 牛证发行正股数实线 + 熊证发行正股数实线 + 牛证券商行权价虚线 + 熊证券商行权价虚线
- [x] 4.3 三轴布局（数量 / 正股数 / 行权价）
- [x] 4.4 底部 6 项 checkbox 控制面板 + visibility 状态
- [x] 4.5 空数据展示"暂无牛熊证发行数据"

## 5. 容器组件 + App.tsx 集成
- [x] 5.1 新建 `client/src/components/charts/ListingDistribution.tsx` 容器（窝轮图上 + CBBC 图下）
- [x] 5.2 App.tsx 在到期分布曲线之后添加 ListingDistribution 组件
- [x] 5.3 传入 `data={chartAnalytics?.listingDateDistribution ?? []}`

## 6. 回归验证
- [x] 6.1 窝轮发行统计图 6 个系列完整渲染，颜色/线型正确
- [x] 6.2 牛熊证发行统计图 6 个系列完整渲染，颜色/线型正确
- [x] 6.3 两图 checkbox 各 6 项，可独立控制显隐
- [x] 6.4 空数据场景正确展示提示
- [x] 6.5 到期分布图等已有图表不受影响
- [x] 6.6 街货率过滤作用于发行统计图
