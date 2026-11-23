## 上下文

到期分布折线图组件 `ExpiryDistribution.tsx` 使用 ECharts 渲染 12 条数据系列。当前购轮街货总值和沽轮街货总值使用默认的实线（solid）样式，与同色系的购轮/沽轮街货(正股数)在视觉上难以区分。

涉及的代码文件：
- **图表组件**：`client/src/components/charts/ExpiryDistribution.tsx`
  - `SeriesMeta` 接口（行 11-16）：定义 `icon` 联合类型 `'bar' | 'line' | 'dashed'`
  - `SERIES_META`（行 18-32）：12 条系列元信息，购轮/沽轮街货总值的 icon 为 `'line'`
  - 系列配置（行 252-273）：购轮/沽轮街货总值的 `lineStyle` 只设置了 `color` 和 `width`，type 默认为 `'solid'`
  - checkbox 面板（行 398-412）：根据 `icon` 类型渲染实线或虚线样式

当前线型层次：
- 实线（solid）：数量柱图、街货总值折线、街货(正股数)折线、CBBC 相关折线
- 虚线（dashed）：加权行权价折线

## 目标 / 非目标

**目标：**
- 将购轮街货总值和沽轮街货总值的折线样式从实线改为点划线（dash-dot）
- 在 checkbox 面板中展示与图表一致的点划线图标
- 形成三档线型层次：实线=街货量/正股数、点划线=街货总值、虚线=加权行权价

**非目标：**
- 不修改其他系列（CBBC 街货总值、街货量、加权行权价等）的线型
- 不修改颜色方案
- 不修改数据逻辑或类型定义

## 决策

### 1. ECharts dash-dot 线型实现

ECharts `lineStyle.type` 支持数组格式自定义虚线模式。使用 `[10, 3, 3, 3]` 表示：10px 长划 → 3px 间隔 → 3px 短划 → 3px 间隔，形成经典的 dash-dot 效果。

**理由**：ECharts 内置只有 `'solid'`、`'dashed'`、`'dotted'` 三种字符串类型，没有原生 `'dashDot'`。使用数组格式是 ECharts 官方推荐的自定义线型方式，灵活且兼容性好。

**替代方案**：
- 使用 `'dotted'`：点线太密集，视觉上与 dashed 差异不明显
- 使用 `'dashed'`：与加权行权价虚线冲突，无法区分

### 2. SeriesMeta icon 类型扩展

在 `SeriesMeta.icon` 联合类型中新增 `'dashDot'`，变为 `'bar' | 'line' | 'dashed' | 'dashDot'`。购轮/沽轮街货总值的 icon 从 `'line'` 改为 `'dashDot'`。

### 3. checkbox 面板样式

在 checkbox 渲染逻辑中为 `'dashDot'` 添加 CSS 样式。使用 `borderStyle: 'dashed'` 配合 `borderWidth: '2px'` 和一个小圆点的方式模拟点划线，或使用 `background` 渐变。最简方案是使用 `dashed` 样式（宽 4px 的短划线），用户可直观区分实线/虚线/点划线。

**实现方式**：checkbox 面板中，dashDot 类型渲染为一条带点划 pattern 的短线，使用 `background: repeating-linear-gradient(...)` 或简化为 `border-style: dashed` + 中间加一个小圆点。

## 风险 / 权衡

- **ECharts 版本兼容**：数组格式的 `lineStyle.type` 在 ECharts 5.x 中已稳定支持，项目使用的 echarts 版本兼容此功能
- **checkbox 图标简化**：CSS 级别无法完美还原 ECharts 的数组虚线模式，checkbox 面板中的点划线图标只是近似表示，用户能通过视觉差异区分即可
- **变更范围极小**：只修改 `ExpiryDistribution.tsx` 一个文件中的几行代码，风险可控
