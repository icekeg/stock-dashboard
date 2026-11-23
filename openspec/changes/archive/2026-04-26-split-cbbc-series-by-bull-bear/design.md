## 上下文

上次变更 `split-expiry-distribution-by-product-type` 已将到期分布图拆为窝轮图（8 系列）和牛熊证图（4 系列）。窝轮图按认购/认沽对称拆分，但牛熊证图仍为合并的 CBBC 数据。本变更继续沿用同一拆分模式，将 CBBC 4 系列拆为牛证/熊证各 4 = 8 系列。

**现有代码结构：**
- `shared/types.ts` — `ExpiryDistributionItem` 含 `cbbcCount`/`cbbcValue`/`cbbcStreetQty`/`cbbcWeightedStrike` 4 个合并字段
- `client/src/utils/analytics.ts` — `calcExpiryDistribution` CBBC 分支仅累加合并字段
- `client/src/components/charts/ExpiryDistributionCBBC.tsx` — 4 系列 + 4 checkbox
- `client/src/components/charts/expiryDistribution.shared.ts` — 颜色/图标/格式化 helper
- `client/src/components/charts/ExpiryDistribution.tsx` — 容器组件，当前 55:40 高度比

## 目标 / 非目标

**目标：**
- 将 CBBC 图 4 系列拆分为 8 系列（牛/熊各 4：数量柱、街货总值点划线、街货(正股数)实线、加权行权价虚线）
- `ExpiryDistributionItem` 新增 8 个牛/熊拆分字段，保留原合并字段向后兼容
- `calcExpiryDistribution` 新增 bull/bear 分支累加和加权行权价计算
- CBBC 图 checkbox 从 4 项扩展为 8 项
- 两图高度调整为 50:50 以容纳对称系列数量
- CBBC 图街货量 Y 轴改为「街货(正股数)」量纲（牛/熊各自 ÷ 行权比例后为正股数）

**非目标：**
- 不修改窝轮图（已拆分完成）
- 不修改汇总卡片
- 不修改其他图表（饼图、回收价、行权价分布）
- 不添加新的数据接口或 API

## 决策

### D1：新增字段命名与合并字段保留

**选择：** 新增 `bullCount`/`bearCount`/`bullValue`/`bearValue`/`bullStreetQtyShares`/`bearStreetQtyShares`/`bullWeightedStrike`/`bearWeightedStrike` 8 个字段，保留原 `cbbcCount`/`cbbcValue`/`cbbcStreetQty`/`cbbcWeightedStrike` 合并字段作为兼容。

**理由：** 与窝轮的 `callWarrantCount`/`putWarrantCount` + 保留 `warrantCount` 模式一致。避免破坏其他消费者（汇总卡片、tooltip formatter 等）。

### D2：CBBC 街货量改为正股数量纲

**选择：** 牛证/熊证各自 `outstandingQty / entitlementRatio` 计算正股数，Y 轴标注「街货(正股数)」。

**理由：** 与窝轮图统一量纲，便于投资者直观对比。CBBC 的 entitlementRatio 通常远大于窝轮，使用份数量纲数值差异巨大，换算正股数后数值更具对比意义。

**替代方案：** 保持份数量纲 — 但与窝轮图不对称，用户难以直观对比。

### D3：柱图堆叠方式

**选择：** 牛证数量柱图在下、熊证数量柱图在上（堆叠），复用窝轮图的认购在下/认沽在上的模式。

**理由：** 看涨（牛证）在下、看跌（熊证）在上，与窝轮图视觉一致。

### D4：颜色方案

**选择：**
- 牛证数量柱：红色 #ef4444（复用原 CBBC 柱色）
- 熊证数量柱：蓝色 #3b82f6（复用原 CBBC 街货总值色 → 冷色系看跌）
- 牛证街货总值点划线：红橙色 #f87171
- 熊证街货总值点划线：天蓝色 #60a5fa
- 牛证街货(正股数)实线：青色 #06b6d4（复用原 CBBC 街货总量色）
- 熊证街货(正股数)实线：紫色 #a855f7
- 牛证加权行权价虚线：粉红 #ec4899（复用原 CBBC 加权行权价色）
- 熊证加权行权价虚线：靛蓝 #6366f1

**理由：** 暖色系=牛证（看涨），冷色系=熊证（看跌），与项目 TYPE_COLORS 一致（bull=#ef4444, bear=#3b82f6）。

### D5：两图高度比调整

**选择：** 窝轮图和 CBBC 图各占 50%（从 55:40 调整为 50:50）。

**理由：** 两图系列数量对称（均为 8），应给予同等垂直空间。

## 风险 / 权衡

| 风险 | 缓解 |
|------|------|
| `ExpiryDistributionItem` 字段过多（已有 ~18 个，再加 8 个 → 26 个） | 合并字段保留但图组件不再使用，未来可考虑分离为 WarrantExpiry / CbbcExpiry 两个子类型 |
| CBBC entitlementRatio 数据质量不确定 | 与窝轮一致：`ratio <= 0` 时 fallback 为 1 |
| 8 系列 CBBC 图视觉拥挤 | 与窝轮图一致的 checkbox 控制面板允许用户按需隐藏 |
