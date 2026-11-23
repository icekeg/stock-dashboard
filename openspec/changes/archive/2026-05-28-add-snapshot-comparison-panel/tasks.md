# 任务清单

## 变更: add-snapshot-comparison-panel

---

## 1. 后端：缓存日期 + 快照读取 API

- [x] 1.1 `server/src/index.ts` 新增 `GET /api/cache-dates` 端点：扫描 data/cache 目录，提取 CBBC 和 Warrant 都有的日期列表，倒序返回
- [x] 1.2 `server/src/index.ts` 新增 `GET /api/snapshot/:date` 端点：读取指定日期的 cbbc + warrant CSV 并解析返回
- [x] 1.3 日期格式校验（YYYY-MM-DD），无效返回 400；文件不存在返回 404
- [x] 1.4 移除 `cacheService.ts` 中 `writeCache` 的缓存清理逻辑（`cleanOldCacheFiles`），保留所有历史缓存

## 2. 前端：API 函数

- [x] 2.1 `client/src/services/api.ts` 新增 `fetchCacheDates()` 函数
- [x] 2.2 `client/src/services/api.ts` 新增 `fetchSnapshot(date)` 函数

## 3. 前端：快照对比面板组件

- [x] 3.1 新建 `client/src/components/comparison/SnapshotComparisonPanel.tsx`
- [x] 3.2 面板包含两个日期下拉选择器 + "对比"按钮
- [x] 3.3 面板打开时调用 `fetchCacheDates()` 填充下拉选项
- [x] 3.4 点击"对比"后并行加载两个快照
- [x] 3.5 对比算法：按当前选中正股过滤后，按产品代码计算消失产品和新发行产品
- [x] 3.6 汇总统计表格：按 4 种类型分行（牛证/熊证/认购证/认沽证）+ 合计行
- [x] 3.7 消失产品列表：CBBC 和窝轮分类，可折叠
- [x] 3.8 新发行产品列表：CBBC 和窝轮分类，可折叠

## 4. 前端：App.tsx 集成

- [x] 4.1 顶部栏新增"快照对比"按钮
- [x] 4.2 新增 showComparison 状态管理面板显隐
- [x] 4.3 在图表区域下方渲染 SnapshotComparisonPanel

## 5. 回归验证

- [ ] 5.1 打开面板后能看到可用日期下拉列表
- [ ] 5.2 选择两个日期并点击对比，展示汇总统计
- [ ] 5.3 消失产品列表正确（CBBC/窝轮分类）
- [ ] 5.4 新发行产品列表正确（CBBC/窝轮分类）
- [ ] 5.5 列表可折叠/展开
- [ ] 5.6 未选日期或选相同日期时对比按钮禁用
- [ ] 5.7 现有看板功能不受影响
