# Design: add-street-qty-curves-and-checkboxes-to-distributions

## 技术决策

### D1：正股数字段命名

**选择：**
- `CallPriceDistributionItem`：新增 `bullStreetQtyShares` / `bearStreetQtyShares`
- `StrikePriceDistributionItem`：新增 `callStreetQtyShares` / `putStreetQtyShares`

**理由：** 与到期分布中已有的 `callStreetQtyShares`/`putStreetQtyShares`/`bullStreetQtyShares`/`bearStreetQtyShares` 命名一致。

### D2：正股数计算公式

**选择：** 每个分布区间内，`streetQtyShares = Σ(outstandingQty / entitlementRatio)`，entitlementRatio ≤ 0 时视为 1。

**理由：** 与到期分布曲线中的正股数计算完全一致，确保不同维度的正股数数值可对比。

### D3：曲线样式

**选择：** 街货(正股数)曲线使用实线(solid)，与到期分布曲线中的正股数系列样式一致。颜色复用到期分布中的对应颜色：
- 回收价分布：牛证街货(正股数) 青色 #06b6d4，熊证街货(正股数) 紫色 #a855f7
- 行权价分布：购轮街货(正股数) 橙色 #fb923c，沽轮街货(正股数) 紫色 #a78bfa

**理由：** 保持项目内颜色语义一致性——同类型数据在不同图表中使用相同颜色。

### D4：双 Y 轴布局

**选择：** 两张图均新增右侧 Y 轴用于正股数曲线，左侧 Y 轴保持数量柱图。

**理由：** 数量和正股数量纲差异大，共用 Y 轴会导致柱图或曲线被压缩。

### D5：checkbox 控制面板方案

**选择：** 参照到期分布曲线的 `expiryDistribution.shared.ts` 中的 `SeriesMeta` + checkbox 面板模式：
- 定义 `SERIES_META` 数组描述每个系列的 key、name、color、icon（bar/line）
- 使用 `useState<Record<string, boolean>>` 管理可见性
- checkbox 面板渲染在图表底部
- 点击 checkbox 切换对应系列的显隐

**理由：** 复用已验证的交互模式，保持 UI 一致性。
