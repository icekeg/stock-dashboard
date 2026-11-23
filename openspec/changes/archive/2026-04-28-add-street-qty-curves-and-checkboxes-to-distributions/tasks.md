# Tasks: add-street-qty-curves-and-checkboxes-to-distributions

## 1. 数据模型：types.ts 新增字段
- [x] 1.1 `CallPriceDistributionItem` 新增 `bullStreetQtyShares: number` 和 `bearStreetQtyShares: number`
- [x] 1.2 `StrikePriceDistributionItem` 新增 `callStreetQtyShares: number` 和 `putStreetQtyShares: number`

## 2. 分析引擎：analytics.ts 扩展
- [x] 2.1 `calcCallPriceDistribution` 初始化新增 `bullStreetQtyShares: 0, bearStreetQtyShares: 0`，累加 `outstandingQty / entitlementRatio`
- [x] 2.2 `calcStrikePriceDistribution` 初始化新增 `callStreetQtyShares: 0, putStreetQtyShares: 0`，累加 `outstandingQty / entitlementRatio`

## 3. 回收价分布图组件改造
- [x] 3.1 定义 SERIES_META 数组（4 项：牛证数量 bar、熊证数量 bar、牛证街货(正股数) line、熊证街货(正股数) line）
- [x] 3.2 新增 `visibility` 状态管理
- [x] 3.3 ECharts option 新增右侧 Y 轴（街货(正股数)）
- [x] 3.4 新增 2 条实线 series（牛证/熊证街货(正股数)）
- [x] 3.5 柱图 series 的 data 根据 visibility 返回实际数据或空数组
- [x] 3.6 底部 checkbox 控制面板（4 项）

## 4. 行权价分布图组件改造
- [x] 4.1 定义 SERIES_META 数组（6 项：牛证/熊证/认购轮/认沽轮数量 bar、购轮/沽轮街货(正股数) line）
- [x] 4.2 新增 `visibility` 状态管理
- [x] 4.3 ECharts option 新增右侧 Y 轴（街货(正股数)）
- [x] 4.4 新增 2 条实线 series（购轮/沽轮街货(正股数)）
- [x] 4.5 柱图 series 的 data 根据 visibility 返回实际数据或空数组
- [x] 4.6 底部 checkbox 控制面板（6 项）

## 5. 回归验证
- [x] 5.1 回收价分布图展示 2 条正股数曲线，颜色正确
- [x] 5.2 行权价分布图展示 2 条正股数曲线，颜色正确
- [x] 5.3 回收价分布图 checkbox 面板 4 项，可独立控制显隐
- [x] 5.4 行权价分布图 checkbox 面板 6 项，可独立控制显隐
- [x] 5.5 正股数曲线使用右侧独立 Y 轴，与数量柱图不共用
- [x] 5.6 柱子点击弹框功能不受影响
- [x] 5.7 到期分布图不受影响
