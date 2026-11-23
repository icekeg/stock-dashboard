## 为什么

当前 high/low 标记同时绘制在价格轴和 AHR999 轴，用户会看到同一标记上下两个同色点；同时 localStorage 初始化时空数组可能覆盖已保存标记，导致刷新或重启后标记消失。

## 变更内容

- 每个 high/low/custom 标记只在 AHR999 曲线上绘制一个点，保留日期辅助线和价格信息 Tooltip。
- 修复标记持久化 hydration 与同步竞态，确保刷新、重启后恢复有效标记。
- 保持单个删除、清空、缩放和自定义价格计算行为。

## 功能 (Capabilities)

### 新增功能

<!-- 无。 -->

### 修改功能

- `bitcoin-ahr999`: 修正标记显示数量并保证本地标记持久化恢复。

## 影响

- `Ahr999Chart` 标记 series 和双轴范围计算。
- `BitcoinPage` localStorage hydration 状态。
- 不改变后端 API、OHLC 缓存或港股功能。
