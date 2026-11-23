# Proposal: add-listing-date-distribution-charts

## 为什么

当前看板仅有"到期分布"维度的图表（按到期日统计产品数量/街货/行权价），缺少"发行分布"维度。投资者需要了解券商的发行节奏——哪些日期集中发行了大量新产品、发行量等价正股数在不同日期的分布、券商在不同日期的发行行权价倾向——以判断券商对后市的看法和布局策略。

## 变更内容

1. **新增窝轮发行统计表**：X 轴为上市日(listingDate)，展示当日发行的认购证/认沽证数量柱图（购轮在下、沽轮在上堆叠）+ 购轮发行正股数曲线 + 沽轮发行正股数曲线 + 购轮券商加权行权价曲线 + 沽轮券商加权行权价曲线，共 6 个系列
2. **新增牛熊证发行统计表**：X 轴为上市日(listingDate)，展示当日发行的牛证/熊证数量柱图（牛证在下、熊证在上堆叠）+ 牛证发行正股数曲线 + 熊证发行正股数曲线 + 牛证券商加权行权价曲线 + 熊证券商加权行权价曲线，共 6 个系列
3. **两张图底部 checkbox 控制面板**：各 6 项 checkbox 对应 6 个系列，可独立控制显隐
4. **数据模型**：新增 `ListingDateDistributionItem` 接口
5. **分析函数**：新增 `calcListingDateDistribution` 按上市日分组统计

## 功能 (Capabilities)

### 新增功能
无

### 修改功能
- `dashboard-ui`: 新增"窝轮发行统计图"需求和"牛熊证发行统计图"需求；修改"看板整体布局"需求（图表区域新增 2 张发行统计图）
- `market-analytics`: 新增"按上市日分组的发行统计"需求

## 影响

- **类型文件**：`shared/types.ts` 新增 `ListingDateDistributionItem` 接口 + `AnalyticsResult` 新增字段
- **分析引擎**：`client/src/utils/analytics.ts` 新增 `calcListingDateDistribution` 函数
- **前端组件**：新建 `ListingDistributionWarrant.tsx` 和 `ListingDistributionCBBC.tsx`（或合并为一个容器+两个子组件）
- **App.tsx**：新增图表区域，传入数据
- **不影响**：后端 API、到期分布图、回收价/行权价分布图、汇总卡片
