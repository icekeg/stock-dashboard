## 设计概述

在前端保留分析层返回的原始到期分布数据，并在窝轮到期图的渲染层生成两条“绘制值”数组。绘制值使用统一的序列填充算法：有效值定义为大于 0 的数；前缀和后缀缺口分别复制最近的有效值；内部缺口按两端有效点的索引距离做线性插值；无有效值时全部保持 0。tooltip formatter 继续读取原始数据对象对应的值，避免把填充值展示为真实统计结果。

为系列显隐增加通用 localStorage 工具。每个图表使用稳定、独立的存储键，初始化时将存储内容与当前系列元数据合并，仅接受布尔值和已知系列键；切换 checkbox 后同时更新 React 状态和 localStorage。读取或写入失败时回退内存状态。覆盖当前存在系列控制面板的六个图表：窝轮/牛熊证到期分布、窝轮/牛熊证发行统计、回收价分布、行权价分布。

### 插值流程

1. 将字段转换为保留两位小数的原始数组。
2. 找到所有大于 0 的有效索引。
3. 没有有效索引时返回原始数组。
4. 用第一个有效值填充其之前的索引，用最后一个有效值填充其之后的索引。
5. 对每个内部缺口按两端有效点的索引距离做线性插值并保留两位小数。
6. 仅把结果用于两条普通加权行权价 line series；券商加权行权价、柱状图及其他曲线保持原逻辑。

### Tooltip 保持原值

ECharts series 的 data 使用带 value 和原始显示字段的对象，或由窝轮图 formatter 根据 series 名称和 dataIndex 从 data 读取原始字段。这样曲线坐标使用填充值，而 tooltip 的购轮/沽轮加权行权价仍显示原始 0.00，其他字段完全不变。

### 显隐存储

新增 seriesVisibility.ts，提供 readSeriesVisibility(storageKey, defaults) 和 writeSeriesVisibility(storageKey, visibility)。存储键前缀为 hk-dashboard:chart-visibility:，图表键分别为 expiry-warrant、expiry-cbbc、listing-warrant、listing-cbbc、call-price、strike-price。初始化时读取并校验 JSON 对象，按 defaults 合并；写入只保存已知键。现有 collapseState 和 category zoom 的 key、行为不改。

### 兼容与生命周期

组件卸载不删除存储。服务端渲染或 localStorage 不可用时使用全部显示的默认值。新增系列加入 SERIES_META 后自动显示，不影响旧用户。该变更不修改 API、快照格式、分析函数和后端数据。
