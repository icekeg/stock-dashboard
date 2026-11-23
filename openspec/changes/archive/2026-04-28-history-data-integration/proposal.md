# Proposal: history-data-integration

## 为什么

当前看板仅展示当日（最新交易日）的衍生品快照数据，用户无法回溯历史，无法对比不同月份的街货分布、行权价集中度等指标的变化趋势。港交所官方提供过往约 12 个月的 CBBC 和窝轮历史月度数据 ZIP 下载（每月一个 ZIP，内含该月各交易日的 CSV 快照），项目已实现 CBBC 历史后端（`fetchCBBCHistory`、`GET /api/cbbc/history/:month`），但前端从未消费；窝轮历史完全未实现。

## 变更内容

1. **后端: 窝轮历史月度数据获取** — 新增 `fetchWarrantHistory(month)` 函数（参照已有 `fetchCBBCHistory`），下载 `https://www.hkex.com.hk/eng/dwrc/download/DW{MM}.zip`，解压后用已有 `parseWarrantCSV` 解析，缓存到 `data/cache/warrant_history_{MM}/`
2. **后端: 窝轮历史 API 端点** — 新增 `GET /api/warrant/history/:month`（参照 CBBC 历史路由），月份参数校验 01-12
3. **后端: 缓存服务扩展** — 新增 `getWarrantHistoryCachePath(month)` 和 `isWarrantHistoryCacheValid(month)` 函数
4. **前端: API 函数** — 新增 `fetchWarrantHistory(month)` 函数
5. **前端: 时间选择器组件** — 新增 `TimeSelector` 组件，展示"今日"按钮 + 12 个月份按钮（当前月往回推 12 个月），选中状态高亮，切换时触发数据重新加载
6. **前端: useDerivativesData 扩展** — hook 新增 `dataMode: 'today' | 'history'` 和 `historyMonth: string` 参数；history 模式下并行调用 `fetchCBBCHistory(month)` + `fetchWarrantHistory(month)`，按正股过滤后返回，下游分析逻辑完全复用
7. **前端: App.tsx 集成** — 新增时间状态管理（`dataMode` + `historyMonth`），将 `TimeSelector` 放在顶部栏正股选择器旁边，将状态传入 hook

## 功能 (Capabilities)

### 新增功能
- **获取窝轮历史月度数据**（`hkex-data-fetcher`）— 后端下载、解压、解析、缓存窝轮历史 ZIP
- **时间选择器**（`dashboard-ui`）— 前端 UI 组件，支持今日/历史月份切换
- **历史数据看板展示**（`dashboard-ui`）— 选择历史月份后，看板以与当日数据相同的布局展示历史快照数据

### 修改功能
- **dashboard-ui / 看板整体布局** — 顶部栏新增时间选择器
- **hkex-data-fetcher / 缓存服务** — 新增窝轮历史缓存路径和有效性检查

## 影响

- **涉及 capabilities**：`hkex-data-fetcher`、`dashboard-ui`
- **不影响**：现有当日数据获取逻辑、图表组件、筛选面板（完全复用）
- **风险**：历史 ZIP 首次下载可能需要 10-30 秒（需展示加载进度）；港交所仅提供约 12 个月历史，更早数据不可用
