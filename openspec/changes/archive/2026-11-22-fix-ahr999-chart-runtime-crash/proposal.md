## 为什么

切换到 Bitcoin AHR999 页面时，图表组件在首次从加载态进入数据态会读取尚未初始化的 ECharts option，导致运行时异常，页面只剩背景色。

## 变更内容

- 对 ECharts `getOption()` 结果增加安全兜底，避免首次渲染读取 undefined 的 `dataZoom`。
- 保持已有缩放恢复和标记居中导航行为不变。
- 增加 Bitcoin 页面运行时渲染验证。

## 功能 (Capabilities)

### 新增功能

<!-- 无。 -->

### 修改功能

- `bitcoin-ahr999`: Bitcoin 页面首次加载必须正常渲染图表。

## 影响

- 仅修改 `client/src/components/charts/Ahr999Chart.tsx` 的 option 读取防护。
- 不改变 API、数据、港股功能或图表交互设计。
