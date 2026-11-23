## 为什么

当前到期分布图中的窝轮街货(正股数)曲线和窝轮数量柱图均为认购证与认沽证合并展示，投资者无法直观对比同一到期日下认购证与认沽证的街货量差异及数量对比，难以快速判断市场多空力量分布。拆分展示认购/认沽可提升分析看板的可读性和实用价值。

## 变更内容

1. **拆分窝轮街货(正股数)曲线**：移除现有的"窝轮街货(正股数)"合并曲线，替换为"购轮街货(正股数)"和"沽轮街货(正股数)"两条独立曲线，分别统计认购证和认沽证的 Σ(outstandingQty / entitlementRatio)
2. **拆分窝轮数量柱图为堆叠柱图**：将到期分布图中的"窝轮数量"单色柱图改为堆叠柱图，认购证（橙色）在下、认沽证（紫色）在上，方便对比认购与认沽数量
3. **新增数据字段**：在到期分布聚合数据中新增 `callWarrantCount`、`putWarrantCount`、`callStreetQtyShares`、`putStreetQtyShares` 四个字段
4. **图表控制面板更新**：底部 checkbox 中"窝轮数量"拆分为"认购证数量"和"认沽证数量"，"窝轮街货(正股数)"拆分为"购轮街货(正股数)"和"沽轮街货(正股数)"

## 功能 (Capabilities)

### 新增功能

（无新增功能模块，本次变更在现有功能模块范围内进行修改）

### 修改功能

- `market-analytics`: 到期分布聚合指标需按认购/认沽拆分窝轮数量和街货(正股数)统计，新增 callWarrantCount、putWarrantCount、callStreetQtyShares、putStreetQtyShares 字段
- `dashboard-ui`: 到期分布图的窝轮数量柱图改为认购/认沽堆叠柱图，窝轮街货(正股数)曲线拆分为购轮/沽轮两条曲线，底部 checkbox 控制面板相应更新

## 影响

- **共享类型**：`shared/types.ts` — `ExpiryGroup` 接口新增 4 个可选字段
- **分析逻辑**：`client/src/utils/analytics.ts` — `analyzeExpiryDistribution` 函数需按 call/put 分别累加窝轮数量和街货正股数
- **图表组件**：`client/src/components/charts/ExpiryDistribution.tsx` — ECharts 配置需增加堆叠柱系列和拆分曲线系列，checkbox 控制面板更新
- **无破坏性变更**：不影响 API 接口、后端数据获取逻辑、筛选功能
