## 技术决策

### D1: products prop 透传

**决策**：为 `ListingDistributionWarrant` 和 `ListingDistributionCBBC` 新增可选 `products?: DerivativeProduct[]` prop。容器组件 `ListingDistribution` 也新增 `products` prop 并向下透传。App.tsx 传入 `chartProducts`。

**理由**：与到期分布图、行权价分布图、回收价分布图完全一致的数据流模式。

### D2: 柱子点击匹配逻辑

**决策**：
- 通过 `params.dataIndex` 获取数据点对应的 `date`（上市日）
- 通过 `params.seriesName` 判断柱子类型（认购证数量/认沽证数量/牛证数量/熊证数量）
- 从 products 中筛选：`p.listingDate === date && p.type === targetType`

**理由**：横轴为日期（非区间），精确匹配 listingDate 即可。

### D3: 复用 ProductDetailModal

**决策**：完全复用现有 `ProductDetailModal` 组件，根据 category（'warrant' 或 'cbbc'）自动展示对应列。

**理由**：弹框组件已经支持窝轮列和 CBBC 列的自动切换，零修改复用。

### D4: seriesName 映射

**决策**：
- 窝轮发行统计图：`'认购证数量' → type='call', category='warrant'`，`'认沽证数量' → type='put', category='warrant'`
- 牛熊证发行统计图：`'牛证数量' → type='bull', category='cbbc'`，`'熊证数量' → type='bear', category='cbbc'`

仅响应数量柱子的 click，忽略曲线系列的 click。
