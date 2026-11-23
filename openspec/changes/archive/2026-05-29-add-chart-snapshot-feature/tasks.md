# 任务清单

## 变更: add-chart-snapshot-feature

---

## 1. 后端：快照 API

- [x] 1.1 `server/src/index.ts` 新增 `POST /api/snapshots` 端点：接收快照 JSON，写入 `data/snapshots/{chartType}_{underlying}_{timestamp}.json`
- [x] 1.2 `server/src/index.ts` 新增 `GET /api/snapshots` 端点：按 query 参数 `chartType` + `underlying` 筛选快照文件，返回元数据数组（文件名、时间戳、标签，按时间倒序）
- [x] 1.3 `server/src/index.ts` 新增 `GET /api/snapshots/:filename` 端点：读取并返回指定快照文件内容
- [x] 1.4 自动创建 `data/snapshots/` 目录（首次写入时）

## 2. 前端：API 函数

- [x] 2.1 `client/src/services/api.ts` 新增 `saveChartSnapshot(data)` 函数
- [x] 2.2 `client/src/services/api.ts` 新增 `fetchSnapshotList(chartType, underlying)` 函数
- [x] 2.3 `client/src/services/api.ts` 新增 `fetchSnapshotData(filename)` 函数

## 3. 前端：回收价分布图快照控件

- [x] 3.1 `CallPriceDistribution.tsx` 新增 snapshotData state + 快照列表 state
- [x] 3.2 图表上方添加"截取快照"按钮 + 快照下拉选择框（默认"实时数据"）
- [x] 3.3 点击截取快照：调用 saveSnapshot 保存当前 data，刷新下拉列表
- [x] 3.4 选择快照：加载快照数据到 snapshotData，图表使用快照数据渲染
- [x] 3.5 选择"实时数据"：清空 snapshotData，图表恢复使用 props.data
- [x] 3.6 正股切换时清空 snapshotData 并刷新快照列表

## 4. 前端：行权价分布图快照控件

- [x] 4.1 `StrikePriceDistribution.tsx` 新增 snapshotData state + 快照列表 state
- [x] 4.2 图表上方添加"截取快照"按钮 + 快照下拉选择框
- [x] 4.3 点击截取快照：调用 saveSnapshot 保存当前 data，刷新下拉列表
- [x] 4.4 选择快照：加载快照数据到 snapshotData，图表使用快照数据渲染
- [x] 4.5 选择"实时数据"：清空 snapshotData，图表恢复使用 props.data
- [x] 4.6 正股切换时清空 snapshotData 并刷新快照列表

## 5. App.tsx 透传

- [x] 5.1 向 CallPriceDistribution 和 StrikePriceDistribution 传入 `underlying` 和 `osPctMin`/`osPctMax` props（快照保存时需要记录）

## 6. 回归验证

- [x] 6.1 回收价分布图截取快照成功，`data/snapshots/` 生成文件
- [x] 6.2 行权价分布图截取快照成功
- [x] 6.3 下拉框列出历史快照，选择后图表渲染快照数据
- [x] 6.4 选择"实时数据"后图表恢复实时计算数据
- [x] 6.5 切换正股后快照列表刷新为新正股的快照
- [x] 6.6 现有图表功能（checkbox、柱子弹框等）不受影响
