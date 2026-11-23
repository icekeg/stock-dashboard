## 上下文

当前 `ExpiryDistribution.tsx` 单一 ECharts 实例承载 12 个系列、单 grid、4 个共享 Y 轴。数据层 `calcExpiryDistribution` 已将每个到期日的窝轮字段（call/put/warrant）与 CBBC 字段（cbbc）合并为一行 `ExpiryDistributionItem`，X 轴（`dates`）天然共享。

用户诉求："到期分布曲线"拆成两张表，窝轮在上、CBBC 在下，统计曲线样式保持不变，并顺带把看板顶部汇总卡片顺序也统一为"窝轮 → CBBC"。

## 目标 / 非目标

**目标：**
- 视觉解耦：两类产品的 Y 轴数值域彻底独立，消除"大数压小数"的视觉压制。
- 阅读聚焦：每图的 tooltip、checkbox 面板、legend 语义只承载一类产品。
- 视觉联动：悬停在任一图时，另一图同列（同到期日）自动显示十字线。
- 组件可演化：两张图未来可独立增减系列、独立调整样式。
- 全局一致性：看板自上而下的阅读顺序统一为"窝轮 → CBBC"，包括汇总卡片。

**非目标：**
- 不改动 `ExpiryDistributionItem` 数据模型与 `calcExpiryDistribution` 计算逻辑。
- 不改动 `dashDot` 点划线样式、不重排曲线/柱图类型。
- 不新增后端接口、不改动 `shared/types.ts` 对外契约。
- 不重构看板其他图表（如价量表、牛熊证比例等）。

## 决策

### 决策 1：单 ECharts 实例（双 grid） vs 多实例（独立组件）

**选择：多实例（3 个独立 React 组件：容器 + 窝轮图 + CBBC 图）。**

**理由：**
- 用户明确要求"拆成 3 个文件"，支持后续独立迭代。
- 两图未来需求发散概率高（窝轮可能新增"隐含波动率"系列、CBBC 可能新增"距收回距离"系列），独立组件边界更清晰。
- 联动仅靠 `axisPointer.link` 这一点优势不足以压过独立组件的可维护性。

**替代方案：** 单实例双 grid 能零成本共享 `axisPointer.link`，但意味着两组系列定义仍挤在同一个 `option` 里，违背"独立演化"目标。

### 决策 2：跨图十字线联动实现

**选择：`echarts.connect()` 分组联动。**

两个子组件各自持有独立 ECharts 实例，在 `onChartReady` 回调里赋予同一个 `group` ID（例如 `expiry-distribution`），然后通过 `echarts.connect('expiry-distribution')` 实现 `tooltip`、`axisPointer` 和 `dataZoom` 的自动联动。

**理由：**
- 这是 ECharts 官方跨实例联动机制，无需自定义事件转发。
- `dataZoom` 天然同步，如果将来加缩放也不需额外代码。
- 容器组件在 `useEffect` 里调用 `connect`，卸载时 `disconnect`，生命周期干净。

**替代方案：** 手动监听 `mousemove` 转发 `dispatchAction` —— 代码量大、易漏事件类型。

### 决策 3：两图高度比例

**选择：窝轮图 `flex: 55`、CBBC 图 `flex: 40`，图间留 ~5% 间隙。**

窝轮 8 个系列（含两条正股数曲线、两条加权行权价），需要更高垂直空间以避免多线挤压；CBBC 仅 4 个系列、视觉负担小。通过 flex 布局实现响应式比例，不硬编码像素。

### 决策 4：checkbox 面板布局

**选择：每图下方独立渲染一组 checkbox，沿用原有样式。**

两组面板各自持有 8 / 4 个可见性开关。容器组件**不**统一管理 `visibleKeys`，两个子组件各自维护自身系列的 `visible` 状态，解耦到底。

**理由：** 符合用户"就地控制"的直觉，消除"这个 checkbox 控制哪张图"的歧义。

### 决策 5：Y 轴命名明确量纲

- 窝轮图街货量轴：`name: '街货量(正股数)'`
- CBBC 图街货总量轴：`name: '街货总量(份)'`
- 街货总值轴两图均保留 `name: '街货总值'` 但数值域独立
- 加权行权价轴两图均为 `name: '加权行权价'`

**理由：** 当前单图把两种不同量纲挤在同一条轴上是语义瑕疵，拆分后应补上显式标注，避免用户误读"两张图的街货量可直接比较"。

### 决策 6：空状态处理

每个子组件各自判定："所有该类产品的日期聚合后数值均为 0" → 显示"暂无窝轮/CBBC 到期数据"提示，不渲染 ECharts。容器组件仅负责传递完整 `data`，不做空状态判定。

### 决策 7：汇总卡片顺序调整落点

看板顶部汇总卡片的容器（推测在 `Dashboard.tsx` 或类似页面级组件）通过简单调换两张卡片组件的 JSX 顺序即可完成，不涉及数据逻辑。作为本次变更的附带改动，写入同一批 tasks。

## 风险 / 权衡

| 风险 | 缓解措施 |
|------|----------|
| `echarts.connect` 在 React StrictMode 双次挂载时可能产生重复 group 注册 | 在 `useEffect` 清理函数中调用 `echarts.disconnect(group)`；或使用 `useId` 生成稳定 group id 并幂等 connect |
| 两图独立 Y 轴后，用户不易直接比较"窝轮街货总值 vs CBBC 街货总值"的绝对量 | 顶部汇总卡片仍展示总值绝对数，图表聚焦"分布形态"而非"绝对量对比"；文档里说明这是预期取舍 |
| 拆成 3 文件后，checkbox 面板样式与 tooltip 配置代码存在重复 | 提取共享常量/小工具到 `client/src/components/charts/expiryDistribution.shared.ts`（颜色、图标类型映射、tooltip formatter helper），避免纯复制粘贴 |
| 新增组件文件可能漏掉样式 class 或 theme token | 保持使用与原组件完全相同的 CSS class / Tailwind utilities，样式零差异 |
| 汇总卡片顺序调整若由父组件以 map 渲染，需改数组顺序而非仅换 JSX | 实施时先定位渲染方式，再精确修改；tasks 中留意此情况 |

## 迁移计划

1. 新建共享常量文件 `expiryDistribution.shared.ts`，抽出颜色/类型/formatter。
2. 新建 `ExpiryDistributionWarrant.tsx`（8 系列 + 自带 checkbox）。
3. 新建 `ExpiryDistributionCBBC.tsx`（4 系列 + 自带 checkbox）。
4. 重构 `ExpiryDistribution.tsx` 为容器：接收 `data`、生成稳定 group id、调用 `echarts.connect`、按 flex 55:40 纵向堆叠两个子组件。
5. 调整看板父组件中汇总卡片的 JSX/数组顺序：窝轮左、CBBC 右。
6. 人工回归：悬停联动、checkbox 切换、窗口缩放、空数据状态。

**回滚策略：** 保留 git 历史，必要时 `git revert` 整个 commit；`calcExpiryDistribution` 不改动，数据层无回滚风险。

