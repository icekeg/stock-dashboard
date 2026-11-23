## 1. SeriesMeta 类型扩展

- [x] 1.1 在 `ExpiryDistribution.tsx` 的 `SeriesMeta.icon` 联合类型中新增 `'dashDot'`，变为 `'bar' | 'line' | 'dashed' | 'dashDot'`

## 2. SERIES_META 元信息更新

- [x] 2.1 将 `callWarrantValue`（购轮街货总值）的 `icon` 从 `'line'` 改为 `'dashDot'`
- [x] 2.2 将 `putWarrantValue`（沽轮街货总值）的 `icon` 从 `'line'` 改为 `'dashDot'`

## 3. ECharts 系列配置更新

- [x] 3.1 将购轮街货总值系列的 `lineStyle` 添加 `type: [10, 3, 3, 3]`（dash-dot 模式）
- [x] 3.2 将沽轮街货总值系列的 `lineStyle` 添加 `type: [10, 3, 3, 3]`（dash-dot 模式）

## 4. checkbox 面板渲染扩展

- [x] 4.1 在 checkbox 面板的线型图标渲染逻辑中，为 `'dashDot'` icon 类型添加点划线 CSS 样式，使其与 `'line'`（实线）和 `'dashed'`（虚线）在视觉上可区分
