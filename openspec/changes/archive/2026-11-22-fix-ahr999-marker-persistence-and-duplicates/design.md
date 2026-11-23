## 上下文

当前一个 marker 会创建价格轴 scatter 与 AHR999 轴 scatter 两个可见点，视觉上形成上下两个同色点。页面使用 ref 标识 hydration 完成，初始化 effect 与持久化 effect 在同一轮执行时会先把空数组写回 localStorage。

## 目标 / 非目标

**目标：**

- 只保留 AHR999 轴上的一个 marker 点；价格和 high/low 详情仍通过列表、Tooltip 和日期辅助线提供。
- 使用 state 表示 hydration 完成，阻止初始空数组覆盖本地记录。

**非目标：**

- 不改变 marker 数据结构、服务端 OHLC、计算公式或缩放交互。

## 决策

- 删除价格轴 high/low/custom scatter；保留 AHR999 轴三类 scatter，右轴只绘制真实 BTC 价格曲线。
- 动态右轴范围只使用真实价格曲线，动态左轴范围继续合并可见 marker AHR999。
- 以 `markersHydrated` state 控制 localStorage 写入：hydration effect 先读取并设置标记，下一轮渲染后才允许保存。

## 风险 / 权衡

- [用户无法在价格轴看到单独 marker 点] → Tooltip、标记列表和竖向日期线仍展示所选价格；单点语义集中在 AHR999 曲线。
- [localStorage 损坏] → 现有解析校验继续忽略无效记录。

## Migration Plan

无需迁移；已有 `bitcoin-ahr999-markers-v1` 数据格式保持不变。

## Open Questions

- 无。
