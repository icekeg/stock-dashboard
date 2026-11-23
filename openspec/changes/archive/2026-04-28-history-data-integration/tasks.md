# Tasks: history-data-integration

## 1. 后端：缓存服务扩展
- [x] 1.1 cacheService.ts 新增 `getWarrantHistoryCachePath(month)` 函数，返回 `data/cache/warrant_history_{month}/`
- [x] 1.2 cacheService.ts 新增 `isWarrantHistoryCacheValid(month)` 函数，检查目录存在且含 `.csv` 文件

## 2. 后端：窝轮历史数据获取
- [x] 2.1 hkexService.ts 新增 `HKEX_WARRANT_HISTORY_URL` 常量 `https://www.hkex.com.hk/eng/dwrc/download/DW`
- [x] 2.2 hkexService.ts 新增 `fetchWarrantHistory(month)` 函数，参照 `fetchCBBCHistory` 实现：检查缓存 → 下载 ZIP → 解压 → 遍历 CSV 用 `parseWarrantCSV` 解析 → 返回合并结果
- [x] 2.3 hkexService.ts 导出 `fetchWarrantHistory`

## 3. 后端：窝轮历史 API 路由
- [x] 3.1 warrant.ts 新增 `GET /api/warrant/history/:month` 路由，月份正则校验 `^(0[1-9]|1[0-2])$`
- [x] 3.2 路由成功返回 `{ data, stale: false, timestamp, dataDate: 'history-{month}' }`，失败返回 503

## 4. 前端：API 函数
- [x] 4.1 api.ts 新增 `fetchWarrantHistory(month)` 函数，60s 超时，路径 `/api/warrant/history/{month}`

## 5. 前端：时间选择器组件
- [x] 5.1 新建 `client/src/components/filters/TimeSelector.tsx`
- [x] 5.2 Props: `dataMode: 'today' | 'history'`、`historyMonth: string`、`onModeChange: (mode, month?) => void`、`disabled: boolean`
- [x] 5.3 渲染 13 个按钮（今日 + 12 个月份），选中高亮蓝色，未选中暗色
- [x] 5.4 月份按钮格式 "MM月"，跨年标注年份（如 "05月(2025)"）
- [x] 5.5 `disabled=true` 时月份按钮不可点击（灰色），"今日"保持选中
- [x] 5.6 溢出时水平滚动

## 6. 前端：useDerivativesData hook 扩展
- [x] 6.1 hook 新增参数 `dataMode: 'today' | 'history'` 和 `historyMonth: string`
- [x] 6.2 `dataMode === 'history'` 时并行调用 `fetchCBBCHistory(month)` + `fetchWarrantHistory(month)`
- [x] 6.3 历史模式返回全量数据后按 `underlying` 前端过滤
- [x] 6.4 历史模式下不启用 `fetchLoadingStatus` 轮询，使用简单加载消息
- [x] 6.5 `dataMode` 或 `historyMonth` 变化时重新加载数据（清空旧数据 + 展示 loading）

## 7. 前端：App.tsx 集成
- [x] 7.1 新增状态 `dataMode` + `historyMonth`
- [x] 7.2 顶部栏中正股选择器右侧添加 `TimeSelector` 组件
- [x] 7.3 `TimeSelector` 的 `disabled` 绑定到 `!selectedUnderlying`
- [x] 7.4 将 `dataMode` 和 `historyMonth` 传入 `useDerivativesData`
- [x] 7.5 历史模式下顶部栏展示数据时间标识（如"历史数据 · 2026年03月"）

## 8. 回归验证
- [x] 8.1 选中正股后默认展示今日数据，与变更前行为一致
- [x] 8.2 点击月份按钮，看板切换为该月份的历史数据
- [x] 8.3 历史数据看板布局、卡片、图表与当日数据一致
- [x] 8.4 历史模式下筛选器正常工作
- [x] 8.5 切换回"今日"，看板恢复当日数据
- [x] 8.6 首次加载历史月份时展示加载进度，缓存命中后秒返
- [x] 8.7 未选正股时月份按钮禁用
- [x] 8.8 历史月份无数据时展示友好提示
- [x] 8.9 窝轮历史 API 正确返回数据（`/api/warrant/history/04` 等）
- [x] 8.10 CBBC 历史 API 正确返回数据（已有实现验证）
