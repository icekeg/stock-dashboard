# Proposal: add-street-qty-curves-and-checkboxes-to-distributions

## 为什么

当前回收价分布表和行权价分布表仅展示产品数量柱状图，缺少街货(正股数)维度的量化曲线。投资者无法直观看到不同回收价/行权价区间的实际持仓规模（正股数），只能看到产品数量，而产品数量不能反映真实的市场持仓分布。同时这两张图也缺少类似到期分布曲线表的 checkbox 控制面板，无法按需显隐系列。

## 变更内容

1. **回收价分布表新增 2 条街货(正股数)曲线**：牛证街货(正股数) + 熊证街货(正股数)，每条曲线为 Σ(outstandingQty / entitlementRatio) 按回收价区间分组
2. **行权价分布表新增 2 条街货(正股数)曲线**：购轮街货(正股数) + 沽轮街货(正股数)，每条曲线为 Σ(outstandingQty / entitlementRatio) 按行权价区间分组
3. **数据模型扩展**：`CallPriceDistributionItem` 新增 `bullStreetQtyShares`/`bearStreetQtyShares` 字段；`StrikePriceDistributionItem` 新增 `callStreetQtyShares`/`putStreetQtyShares` 字段
4. **分析函数扩展**：`calcCallPriceDistribution` 和 `calcStrikePriceDistribution` 中新增正股数累加
5. **回收价分布表底部 checkbox 控制面板**：4 个 checkbox（牛证数量、熊证数量、牛证街货(正股数)、熊证街货(正股数)），可独立控制显隐
6. **行权价分布表底部 checkbox 控制面板**：6 个 checkbox（牛证数量、熊证数量、认购轮数量、认沽轮数量、购轮街货(正股数)、沽轮街货(正股数)），可独立控制显隐

## 功能 (Capabilities)

### 新增功能
无

### 修改功能
- `dashboard-ui`: 修改"回收价分布曲线图"需求（新增 2 条正股数曲线 + checkbox 面板）；修改"行权价分布曲线图"需求（新增 2 条正股数曲线 + checkbox 面板）
- `market-analytics`: 修改回收价分布和行权价分布的统计需求（新增正股数字段）

## 影响

- **类型文件**：`shared/types.ts` 新增 4 个字段
- **分析引擎**：`client/src/utils/analytics.ts` 两个分布统计函数扩展
- **前端组件**：`CallPriceDistribution.tsx`（新增曲线 + Y 轴 + checkbox）、`StrikePriceDistribution.tsx`（新增曲线 + Y 轴 + checkbox）
- **不影响**：到期分布图、饼图、汇总卡片、后端 API
