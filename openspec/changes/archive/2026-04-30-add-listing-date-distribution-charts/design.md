# Design: add-listing-date-distribution-charts

## 技术决策

### D1：数据模型 — ListingDateDistributionItem

**选择：** 新增 `ListingDateDistributionItem` 接口，与 `ExpiryDistributionItem` 结构对称但字段精简：

```typescript
export interface ListingDateDistributionItem {
  date: string;  // 上市日 YYYY-MM-DD
  // 窝轮
  callCount: number;       // 当日发行认购证数量
  putCount: number;        // 当日发行认沽证数量
  callIssueQtyShares: number;  // 购轮发行正股数 = Σ(issueSize / entitlementRatio)
  putIssueQtyShares: number;   // 沽轮发行正股数
  callIssuerWeightedStrike: number; // 购轮券商加权行权价
  putIssuerWeightedStrike: number;  // 沽轮券商加权行权价
  // CBBC
  bullCount: number;       // 当日发行牛证数量
  bearCount: number;       // 当日发行熊证数量
  bullIssueQtyShares: number;  // 牛证发行正股数
  bearIssueQtyShares: number;  // 熊证发行正股数
  bullIssuerWeightedStrike: number; // 牛证券商加权行权价
  bearIssuerWeightedStrike: number; // 熊证券商加权行权价
}
```

**理由：** 所有字段在一个接口中，两张图表各取所需字段。比拆分为两个接口更简洁（共用同一个分析函数）。

### D2：分析函数 — calcListingDateDistribution

**选择：** 新增 `calcListingDateDistribution(products)` 函数，按 `listingDate` 分组统计。计算逻辑参照 `calcExpiryDistribution` 但统计维度改为发行量：
- 数量：直接计数
- 发行正股数：`issueSize / entitlementRatio`（而非 `outstandingQty / entitlementRatio`）
- 券商加权行权价：`Σ(发行正股数 × strikePrice) / Σ(发行正股数)`

### D3：组件结构

**选择：** 参照到期分布曲线的容器+子组件模式：
- `ListingDistribution.tsx`（容器）：flex 纵向布局，窝轮发行图在上、CBBC 发行图在下
- `ListingDistributionWarrant.tsx`：6 系列（购轮数量柱图 + 沽轮数量柱图 + 购轮发行正股数曲线 + 沽轮发行正股数曲线 + 购轮券商加权行权价虚线 + 沽轮券商加权行权价虚线）
- `ListingDistributionCBBC.tsx`：6 系列（牛证数量柱图 + 熊证数量柱图 + 牛证发行正股数曲线 + 熊证发行正股数曲线 + 牛证券商加权行权价虚线 + 熊证券商加权行权价虚线）

### D4：颜色与线型

**选择：** 复用到期分布曲线中对应类型的颜色方案：
- 窝轮图：购轮柱图 #f97316、沽轮柱图 #8b5cf6、购轮正股数 #fb923c 实线、沽轮正股数 #a78bfa 实线、购轮券商行权价 #ea580c 虚线、沽轮券商行权价 #7c3aed 虚线
- CBBC图：牛证柱图 #ef4444、熊证柱图 #3b82f6、牛证正股数 #06b6d4 实线、熊证正股数 #a855f7 实线、牛证券商行权价 #be185d 虚线、熊证券商行权价 #4338ca 虚线

**理由：** 同类型数据在不同图表中保持颜色语义一致。

### D5：Y 轴布局

**选择：** 三轴布局（与到期分布曲线一致）：
- yAxis[0]：数量（左侧，柱图）
- yAxis[1]：发行正股数（右侧第一个）
- yAxis[2]：加权行权价（右侧第二个，offset）

### D6：checkbox 面板

**选择：** 每张图底部各 6 个 checkbox，复用到期分布曲线的 SeriesMeta + visibility 状态模式。

### D7：图表位置

**选择：** 放在到期分布曲线区域之后、回收价/行权价分布之前。
