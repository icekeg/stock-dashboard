## 上下文

当前到期分布曲线中各类型的加权行权价均按街货量正股数（`outstandingQty / entitlementRatio`）加权。本变更新增按发行量正股数（`issueSize / entitlementRatio`）加权的"券商加权行权价"，共 4 条新曲线。

**现有计算模式（以购轮为例）：**
- 购轮加权行权价 = Σ(callStreetQtyShares × strikePrice) / Σ(callStreetQtyShares)
- 其中 callStreetQtyShares = outstandingQty / entitlementRatio

**新增计算模式（以购轮为例）：**
- 购轮券商加权行权价 = Σ(callIssueQtyShares × strikePrice) / Σ(callIssueQtyShares)
- 其中 callIssueQtyShares = issueSize / entitlementRatio

## 目标 / 非目标

**目标：**
- 在 `ExpiryDistributionItem` 新增 4 个券商加权行权价字段
- 在 `calcExpiryDistribution` 中新增发行量正股数累加和券商加权行权价计算
- 窝轮图新增 2 条虚线（购轮/沽轮券商加权行权价）
- 牛熊证图新增 2 条虚线（牛证/熊证券商加权行权价）
- 两图 checkbox 各新增 2 项

**非目标：**
- 不修改现有街货加权行权价曲线
- 不修改汇总卡片、其他图表
- 不新增 API

## 决策

### D1：字段命名

**选择：** `callIssuerWeightedStrike`、`putIssuerWeightedStrike`、`bullIssuerWeightedStrike`、`bearIssuerWeightedStrike`

**理由：** 与现有 `callWarrantWeightedStrike`、`bullWeightedStrike` 命名对称，`Issuer` 前缀明确表示发行量视角。

### D2：曲线样式

**选择：** 使用虚线（dashed），与现有加权行权价虚线一致，但使用不同颜色以区分。
- 购轮券商加权行权价：深橙 #ea580c（比购轮行权价 #f59e0b 更深）
- 沽轮券商加权行权价：深紫 #7c3aed（比沽轮行权价 #c084fc 更深）
- 牛证券商加权行权价：玫红 #be185d（比牛证行权价 #ec4899 更深）
- 熊证券商加权行权价：深靛蓝 #4338ca（比熊证行权价 #6366f1 更深）

**理由：** 同类型的街货 vs 券商行权价使用同色系但不同明度，便于对比。

### D3：Accumulator 临时字段

**选择：** 新增 `_callIssueStrikeSum`、`_putIssueStrikeSum`、`_bullIssueStrikeSum`、`_bearIssueStrikeSum`、`_callIssueQtyShares`、`_putIssueQtyShares`、`_bullIssueQtyShares`、`_bearIssueQtyShares` 共 8 个临时字段。

**理由：** 与现有 `_callStrikeSum` + `callStreetQtyShares` 对应的模式一致，在二次遍历中计算最终加权行权价。发行量正股数需要独立累加（不能复用街货正股数）。

## 风险 / 权衡

| 风险 | 缓解 |
|------|------|
| `ExpiryDistributionItem` 字段继续增多 | 4 个新字段可接受，未来可考虑分离子类型 |
| 窝轮图 10 系列 + CBBC 图 10 系列视觉拥挤 | checkbox 默认全选但用户可按需隐藏 |
| issueSize 为 0 的产品 | entitlementRatio ≤ 0 fallback 为 1，issueSize 为 0 不影响加权（贡献为 0） |
