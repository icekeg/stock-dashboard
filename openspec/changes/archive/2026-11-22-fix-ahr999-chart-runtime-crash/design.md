## 上下文

Bitcoin 图表 effect 在加载态创建 ECharts 实例，数据返回后再次执行 effect。首次数据态执行时实例可能尚未产生 option，直接读取 `chart.getOption().dataZoom` 会抛出 TypeError，阻断 React 页面渲染。

## 目标 / 非目标

**目标：**

- 在 ECharts option 尚未初始化时使用空 option 和默认缩放范围。
- 在已有 option 时继续保留当前缩放范围和标记居中逻辑。

**非目标：**

- 不重构图表、不改变数据接口、不修改缩放算法。

## 决策

- 使用 `chart.getOption?.() || {}`，再安全读取 `dataZoom`；focus 导航路径使用同样的防护。
- 默认缩放仍为最近 30% 数据，只有读取到已有 option 时才恢复既有范围。

## 风险 / 权衡

- [首次渲染无法恢复旧缩放] → 首次没有旧缩放是预期行为，使用默认范围；后续更新仍保留范围。

## Migration Plan

无需迁移或缓存变更，重新构建前端即可。

## Open Questions

- 无。
