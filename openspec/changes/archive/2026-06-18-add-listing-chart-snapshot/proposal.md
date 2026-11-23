## 为什么

回收价分布和行权价分布图已具备快照功能，用户可以保存当前过滤状态的统计数据以便日后对比。牛熊证发行统计图和窝轮发行统计图同样需要此能力——用户希望记录某一时刻的发行趋势数据，方便跨时间段对比分析券商布局变化。

此外，原有快照策略允许每天截取多次（按时间戳区分），导致快照积累过多。实际只需每天保留一份最新数据即可，当天重复截取应覆盖已有快照。不同股票的快照需独立存储和加载。

## 变更内容

- 为窝轮发行统计图（WarrantListingDistribution）添加快照工具栏：截取快照按钮 + 快照下拉选择器
- 为牛熊证发行统计图（CBBCListingDistribution）添加快照工具栏：截取快照按钮 + 快照下拉选择器
- **修改全局快照保存策略**：文件名从 `{chartType}_{underlying}_{timestamp}.json` 改为 `{chartType}_{underlying}_{YYYY-MM-DD}.json`，同日同股同图表覆盖写入
- 复用并修改 `SnapshotToolbar` 组件和后端 `/api/snapshots` API
- 新增 chartType 标识：`warrantlisting` 和 `cbbclisting`

## 功能 (Capabilities)

### 新增功能

无。复用并增强已有的 `chart-snapshot` 后端能力。

### 修改功能

- `dashboard-ui`: 窝轮发行统计图和牛熊证发行统计图需求中追加快照相关场景
- `chart-snapshot`: 修改快照保存策略为每日唯一（按日期覆盖），扩展 chartType 涵盖 warrantlisting 和 cbbclisting

## 影响

- `client/src/components/charts/ListingDistributionWarrant.tsx`：接入 SnapshotToolbar，新增 snapshotData state
- `client/src/components/charts/ListingDistributionCBBC.tsx`：同上
- `client/src/components/charts/SnapshotToolbar.tsx`：修改 timestamp 生成逻辑，使用日期而非完整时间戳
- `client/src/services/api.ts`：无修改
- `server/src/index.ts`：修改 POST /api/snapshots 端点，文件名使用日期，同名文件覆盖写入
- `App.tsx`：向两个发行统计图组件透传 underlying 和 osPctMin/osPctMax props
