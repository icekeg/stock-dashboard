## 上下文

现有 high/low 标记由 `BitcoinPage` 保存为内存数组并传给双轴 `Ahr999Chart`。图表已有 dataZoom 和日期 category 轴，但页面没有接收图表日期点击，也没有保存标记配置。当前标记模型的 `kind` 只有 `high|low`，价格字段已经足以承载自定义价格。

## 目标 / 非目标

**目标：**

- 使用版本化 localStorage 保存和恢复 marker 配置，恢复后重新计算 AHR999。
- 图表点击日期时回调页面更新日期输入；添加标记后保持当前缩放可见跨度并将新日期居中。
- 支持删除单个标记、清空标记和同 key 替换。
- 增加 `custom` marker 类型，日期范围内输入有限正数价格并计算/绘制对应 AHR999。
- custom/high/low 都参与 Tooltip 和可见区间双轴范围。

**非目标：**

- 不将标记写入后端或历史 OHLC/AHR999 数据。
- 不跨浏览器、跨用户同步，不增加 marker API。
- 不改变现有 high/low 的 Binance OHLC 获取逻辑。

## 决策

1. **localStorage 持久化。** 使用 `bitcoin-ahr999-markers-v1` 保存 `{date,kind,price}`，加载时校验日期、类型和正数价格；AHR999 作为派生值重新计算，避免保存过期指标。恢复 high/low 时按需补取 OHLC 仅用于 Tooltip，网络失败仍保留已保存价格标记。
2. **点击日期回调。** 图表监听 `click`，优先读取 series data 的日期或 xAxis `value`，调用 `onDateSelect(date)`；日期仍由页面校验是否存在于当前日线。
3. **保持缩放跨度居中导航。** 图表在 marker 变化前后读取当前 dataZoom 的 start/end 或 startValue/endValue，计算可见点数量；添加完成后以新日期为中心 dispatch `dataZoom`，不强制跳回默认最近 30% 范围。
4. **扩展 marker kind。** `BitcoinMarkerKind` 增加 `custom`；custom 添加时不请求 OHLC，只校验价格并按目标日期的 `ma200` 计算。图表为 custom 使用独立紫色 scatter，Tooltip 明确标记来源。
5. **持久化同步护栏。** 首次 hydration 完成前禁止把初始空数组写回 localStorage；每次 add/remove/clear 后同步，损坏数据被忽略并清理，标记仅保留当前页面会话之外的浏览器本地状态。

## 风险 / 权衡

- [localStorage 被清空或内容损坏] → 忽略无效记录并以空标记启动，不影响历史曲线。
- [恢复 high/low 时 OHLC 网络失败] → 使用已保存价格和重新计算的 AHR999，Tooltip 的 OHLC 细节标为不可用。
- [极端 custom 价格扩展轴范围] → 与现有 marker 一样参与可见范围，允许单独删除。
- [点击曲线与缩放拖动事件冲突] → 仅处理带日期的 series/xAxis click，不响应 dataZoom 控件拖动。

## Migration Plan

无需服务端迁移。旧版本没有 marker localStorage 数据时以空列表启动；新版本自动创建 v1 key。回滚时可忽略该 key，不影响已有 OHLC 缓存。

## Open Questions

- 暂不提供 marker 导入导出；如需跨设备分析批次，另立变更设计文件格式。
