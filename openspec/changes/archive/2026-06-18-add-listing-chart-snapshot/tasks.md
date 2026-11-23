# 任务清单

## 变更: add-listing-chart-snapshot

---

## 1. 后端：快照保存改为每日唯一覆盖

- [x] 1.1 `server/src/index.ts` POST /api/snapshots：文件名从 `{chartType}_{underlying}_{timestamp}.json` 改为 `{chartType}_{underlying}_{YYYY-MM-DD}.json`，已存在则覆盖
- [x] 1.2 GET /api/snapshots 列表：返回的 label 从时间戳改为日期字符串

## 2. 前端：SnapshotToolbar 适配每日覆盖

- [x] 2.1 `SnapshotToolbar.tsx` handleSave 中 timestamp 改为当天日期字符串 `YYYY-MM-DD`
- [x] 2.2 下拉列表 label 显示日期格式

## 3. 窝轮发行统计图快照

- [x] 3.1 `ListingDistributionWarrant.tsx` 新增 snapshotData state + SnapshotToolbar（chartType=warrantlisting）
- [x] 3.2 图表使用 effectiveData 渲染，正股切换时清空并刷新

## 4. 牛熊证发行统计图快照

- [x] 4.1 `ListingDistributionCBBC.tsx` 新增 snapshotData state + SnapshotToolbar（chartType=cbbclisting）
- [x] 4.2 图表使用 effectiveData 渲染，正股切换时清空并刷新

## 5. App.tsx 透传

- [x] 5.1 向 ListingDistribution 容器及子组件传入 underlying 和 osPctMin/osPctMax props

## 6. 回归验证

- [x] 6.1 截取快照生成文件名为 `{chartType}_{underlying}_{YYYY-MM-DD}.json`
- [x] 6.2 同日重复截取同图表同股票，文件被覆盖而非新增
- [x] 6.3 不同股票截取快照，文件独立存在互不覆盖
- [x] 6.4 下拉框列出历史快照（按日期倒序），选择后图表渲染快照数据
- [x] 6.5 选择"实时数据"后图表恢复
- [x] 6.6 已有 callprice/strikeprice 图表快照功能同样适用新策略
- [x] 6.7 现有图表功能（checkbox、柱子弹框等）不受影响
