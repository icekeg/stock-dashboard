## 上下文

`calcCallPriceDistribution` 当前复用自适应档距算法。该算法以约 20 个区间为目标，会根据最小/最大回收价范围在 20 和 50 等候选值之间切换，导致相邻日期的区间标签不一致。

## 目标 / 非目标

**目标：**

- 所有非空 CBBC 回收价区间的 `rangeMax - rangeMin` 恒为 20。
- 仍覆盖当前筛选数据的最小和最大回收价，单值数据仍产生至少一个区间。

**非目标：**

- 不修改行权价分布的自适应档距。
- 不改变产品筛选、柱图滑条、Tooltip、明细弹框或统计字段。

## 决策

- 在回收价分布函数中使用独立常量 `CALL_PRICE_BIN_SIZE = 20`，不再调用 `calcAdaptiveBinSize`。
- 保留现有 `floor(min / binSize)` 与 `ceil(max / binSize)` 对齐方式，并通过 `binStart + binSize` 保证单值场景有一个区间。
- 回归测试覆盖单值区间、跨多个区间数据以及所有输出区间固定为 20。

## 风险 / 权衡

- [区间数量可能增加] → 已有分类轴 slider 会在类别较多时启用，图表高度不变且仍可浏览全部区间。

## Migration Plan

无需迁移，纯统计函数变更。

## Open Questions

无。
