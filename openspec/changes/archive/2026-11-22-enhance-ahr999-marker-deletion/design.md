## 上下文

Bitcoin 页面已有 `removeMarker(id)` 和清空全部按钮，但标记列表是扁平展示，日期级别删除不方便，单个删除按钮也只有符号 ×，不够明确。

## 目标 / 非目标

**目标：**

- 保留单标记删除并改为明确的“删除”操作。
- 按日期分组显示标记，为每组提供“删除当天标记”。
- 复用现有 `setMarkers`，由 localStorage effect 自动持久化。

**非目标：**

- 不改变 marker 数据结构、图表 series 或服务端接口。

## 决策

- 页面渲染前使用 `Map<string, BitcoinPriceMarker[]>` 按日期分组。
- 单个删除按 marker id 过滤；日期删除按 date 过滤；两者都通过同一个 markers 状态触发图表和 localStorage 更新。
- 按钮文案明确区分“删除”和“删除当天标记”，保留“清空标记”作为全量操作。

## 风险 / 权衡

- [日期组删除误操作] → 按钮文案明确显示日期范围，删除后不影响其他日期。

## Migration Plan

无需迁移，现有标记数据直接复用。

## Open Questions

- 无。
