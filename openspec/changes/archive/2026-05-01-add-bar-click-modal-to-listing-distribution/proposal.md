## 为什么

窝轮到期曲线表和牛熊证到期分布曲线表已支持点击柱子弹出产品明细列表，但新增的窝轮发行统计表和牛熊证发行统计表尚无此功能。用户希望在发行统计图中也能点击购轮/沽轮/牛证/熊证数量柱子查看该日期发行的具体产品信息。

## 变更内容

1. 窝轮发行统计图（ListingDistributionWarrant）：点击认购证数量柱子弹出该上市日所有认购证明细；点击认沽证数量柱子弹出该上市日所有认沽证明细
2. 牛熊证发行统计图（ListingDistributionCBBC）：点击牛证数量柱子弹出该上市日所有牛证明细；点击熊证数量柱子弹出该上市日所有熊证明细
3. 弹框复用现有 `ProductDetailModal` 组件，列字段与对应类型一致（窝轮列 vs CBBC 列）

## 功能 (Capabilities)

### 新增功能

无

### 修改功能

- `dashboard-ui`: 窝轮发行统计图和牛熊证发行统计图新增柱子点击弹出产品明细列表交互

## 影响

- 前端组件：`ListingDistributionWarrant.tsx`、`ListingDistributionCBBC.tsx` 新增 products prop + click 事件 + modal
- 容器组件：`ListingDistribution.tsx` 透传 products
- `App.tsx`：向 ListingDistribution 传入 chartProducts
- 无后端影响
