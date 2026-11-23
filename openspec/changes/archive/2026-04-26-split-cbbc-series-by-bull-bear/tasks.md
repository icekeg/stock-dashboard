## 1. 类型定义扩展

- [x] 1.1 在 `shared/types.ts` 的 `ExpiryDistributionItem` 中新增 8 个牛/熊拆分字段：`bullCount`、`bearCount`、`bullValue`、`bearValue`、`bullStreetQtyShares`、`bearStreetQtyShares`、`bullWeightedStrike`、`bearWeightedStrike`，保留原合并字段（`cbbcCount`/`cbbcValue`/`cbbcStreetQty`/`cbbcWeightedStrike`）向后兼容

## 2. 分析引擎扩展

- [x] 2.1 修改 `client/src/utils/analytics.ts` 的 `calcExpiryDistribution`：在 CBBC 分支中按 `p.type === 'bull'` / `'bear'` 分别累加 `bullCount`/`bearCount`、`bullValue`/`bearValue`
- [x] 2.2 在 CBBC 分支中计算正股数：`bullStreetQtyShares += outstandingQty / entitlementRatio`、`bearStreetQtyShares += outstandingQty / entitlementRatio`（ratio ≤ 0 时 fallback 为 1）
- [x] 2.3 在 Accumulator 中新增 `_bullStrikeSum` 和 `_bearStrikeSum` 临时字段，二次遍历时计算 `bullWeightedStrike = _bullStrikeSum / bullStreetQtyShares`、`bearWeightedStrike = _bearStrikeSum / bearStreetQtyShares`

## 3. CBBC 图组件改造

- [x] 3.1 修改 `ExpiryDistributionCBBC.tsx` 的 `SERIES_META` 从 4 项扩展为 8 项：牛证数量(bar)、熊证数量(bar)、牛证街货总值(dashDot)、熊证街货总值(dashDot)、牛证街货(正股数)(line)、熊证街货(正股数)(line)、牛证加权行权价(dashed)、熊证加权行权价(dashed)
- [x] 3.2 修改 ECharts series 配置：牛证/熊证数量柱图使用 stack 堆叠（牛证在下、熊证在上）；街货总值使用点划线；街货(正股数)使用实线；加权行权价使用虚线
- [x] 3.3 修改 Y 轴第 3 条的 `name` 从"街货总量(份)"改为"街货(正股数)"
- [x] 3.4 更新空数据判定逻辑：检查 `bullCount`/`bearCount`/`bullValue`/`bearValue`/`bullStreetQtyShares`/`bearStreetQtyShares` 是否全部为 0
- [x] 3.5 checkbox 面板自动适配 8 项（已由 SERIES_META 驱动）

## 4. 容器组件高度调整

- [x] 4.1 修改 `ExpiryDistribution.tsx` 容器的高度比例从 55:40 调整为 50:50

## 5. 共享常量更新

- [x] 5.1 如需要，在 `expiryDistribution.shared.ts` 的 `buildTooltipFormatter` 中确保新系列名称（含"街货(正股数)"、"牛证"、"熊证"等关键字）能正确匹配格式化规则

## 6. 回归验证

- [x] 6.1 牛熊证图 8 个系列完整渲染，颜色/线型与设计文档一致
- [x] 6.2 牛证/熊证数量柱图正确堆叠（牛证在下、熊证在上）
- [x] 6.3 鼠标悬停在任一图时，另一图同到期日位置出现联动十字线
- [x] 6.4 牛熊证图 tooltip 展示 8 项 CBBC 系列数据，禁止混入窝轮数据
- [x] 6.5 两图 checkbox 各自独立切换（窝轮 8 个 + CBBC 8 个），互不影响
- [x] 6.6 按月聚合切换两图同步工作，牛/熊各系列数据按月正确累加
- [x] 6.7 空数据场景（牛证无数据 / 熊证无数据 / 两者都无数据）均正确展示
- [x] 6.8 两图高度对称（约 50:50），1280px 最小宽度下无水平滚动
