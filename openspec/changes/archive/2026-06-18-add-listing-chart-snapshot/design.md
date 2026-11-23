## 上下文

项目已有完整的图表快照体系：
- 后端 `/api/snapshots` 三个端点（POST 保存、GET 列表、GET 读取）支持任意 chartType
- 前端 `SnapshotToolbar` 可复用组件（截取按钮 + 下拉选择器）
- `CallPriceDistribution` 和 `StrikePriceDistribution` 已接入快照功能

现需为窝轮发行统计图和牛熊证发行统计图接入相同机制，同时调整全局快照策略为**每日唯一**。

## 目标 / 非目标

**目标：**
- 窝轮发行统计图和牛熊证发行统计图支持截取快照和切换历史快照查看
- 全局快照策略改为每天每图表每股票只保留一份，当天重复截取覆盖已有数据
- 不同股票代码的快照独立存储，互不影响

**非目标：**
- 不新增 SnapshotToolbar 功能（如删除快照、重命名等）
- 不改变发行统计图的计算逻辑或展示样式

## 决策

### 1. 文件命名策略（全局影响）

**旧格式**：`{chartType}_{underlying}_{ISO-timestamp}.json`（允许同日多快照）
**新格式**：`{chartType}_{underlying}_{YYYY-MM-DD}.json`（每日唯一）

示例：`warrantlisting_00700_2026-05-29.json`

理由：用户只关心每天的最新状态，同日多份快照无实际分析价值。

### 2. 覆盖策略

后端 `POST /api/snapshots` 写入时：
- 根据 chartType + underlying + 当天日期生成文件名
- 若文件已存在，直接覆盖（fs.writeFileSync）
- 无需检测冲突或版本管理

### 3. 股票区分

文件名中包含 `underlying` 字段（如 `00700`、`09988`），查询列表时按 `chartType + underlying` 过滤，确保不同股票快照独立。

### 4. chartType 命名

| 图表 | chartType |
|------|-----------|
| 回收价分布 | `callprice` |
| 行权价分布 | `strikeprice` |
| 窝轮发行统计 | `warrantlisting` |
| 牛熊证发行统计 | `cbbclisting` |

### 5. 前端 SnapshotToolbar 修改

- `handleSave` 中 timestamp 改为 `new Date().toISOString().slice(0, 10)`（只取日期部分）
- 下拉列表 label 显示日期（如 "2026-05-29"）

### 6. effectiveData 模式

与回收价/行权价分布图一致：
```
const effectiveData = snapshotData || data;
```

## 风险 / 权衡

| 风险 | 缓解措施 |
|------|----------|
| 修改文件名格式导致旧快照无法被列表接口匹配 | 旧文件仍可通过 filename 直接读取；列表接口按前缀匹配不受影响 |
| 当天覆盖可能丢失有用数据 | 用户明确要求每天只保留一份，设计意图即是如此 |
| 不同时区可能导致"同日"判断不一致 | 使用客户端本地日期（用户所在时区），符合用户心智模型 |
