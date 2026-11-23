## 1. 类型定义扩展

- [x] 1.1 在 `shared/types.ts` 的 `ExpiryDistributionItem` 中新增 4 个券商加权行权价字段：`callIssuerWeightedStrike`、`putIssuerWeightedStrike`、`bullIssuerWeightedStrike`、`bearIssuerWeightedStrike`

## 2. 分析引擎扩展

- [x] 2.1 在 `client/src/utils/analytics.ts` 的 `calcExpiryDistribution` Accumulator 中新增 8 个临时字段：`_callIssueQtyShares`、`_putIssueQtyShares`、`_bullIssueQtyShares`、`_bearIssueQtyShares`（发行量正股数累加）+ `_callIssueStrikeSum`、`_putIssueStrikeSum`、`_bullIssueStrikeSum`、`_bearIssueStrikeSum`（发行量正股数 × strikePrice 累加）
- [x] 2.2 在 map 初始化中为 4 个新字段和 8 个临时字段设置初始值 0
- [x] 2.3 在窝轮分支中按 call/put 分别累加 `issueSize / entitlementRatio`（发行量正股数）和 `发行量正股数 × strikePrice`
- [x] 2.4 在 CBBC 分支中按 bull/bear 分别累加 `issueSize / entitlementRatio`（发行量正股数）和 `发行量正股数 × strikePrice`
- [x] 2.5 在二次遍历中计算 4 个券商加权行权价：`callIssuerWeightedStrike = _callIssueStrikeSum / _callIssueQtyShares`（分母为 0 时结果为 0），其余类推
- [x] 2.6 在输出 destructuring 中排除 8 个新临时字段

## 3. 窝轮图组件扩展

- [x] 3.1 在 `ExpiryDistributionWarrant.tsx` 的 `SERIES_META` 中新增 2 项：购轮券商加权行权价（dashed, #ea580c）、沽轮券商加权行权价（dashed, #7c3aed）
- [x] 3.2 在 ECharts series 中新增 2 条虚线，使用 yAxis[3]（价格轴），数据映射 `callIssuerWeightedStrike` 和 `putIssuerWeightedStrike`

## 4. 牛熊证图组件扩展

- [x] 4.1 在 `ExpiryDistributionCBBC.tsx` 的 `SERIES_META` 中新增 2 项：牛证券商加权行权价（dashed, #be185d）、熊证券商加权行权价（dashed, #4338ca）
- [x] 4.2 在 ECharts series 中新增 2 条虚线，使用 yAxis[3]（价格轴），数据映射 `bullIssuerWeightedStrike` 和 `bearIssuerWeightedStrike`

## 5. tooltip formatter 适配

- [x] 5.1 确认 `buildTooltipFormatter` 中"行权价"关键字匹配规则能正确格式化新系列名称（含"券商加权行权价"）

## 6. 回归验证

- [x] 6.1 窝轮图 10 个系列完整渲染，新增 2 条券商加权行权价虚线颜色/线型正确
- [x] 6.2 牛熊证图 10 个系列完整渲染，新增 2 条券商加权行权价虚线颜色/线型正确
- [x] 6.3 券商加权行权价数值与街货加权行权价有合理差异（发行量 vs 街货量）
- [x] 6.4 两图 checkbox 各 10 个，新增 2 项可独立控制显隐
- [x] 6.5 tooltip 中券商加权行权价系列正确显示价格格式
- [x] 6.6 按月聚合模式下券商加权行权价按月正确重新计算
- [x] 6.7 空数据场景正常展示
- [x] 6.8 跨图十字线联动正常
