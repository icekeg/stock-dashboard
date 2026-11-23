# 任务清单

## 变更: add-force-download-button

---

## 1. 后端：强制下载 API

- [x] 1.1 `server/src/index.ts` 新增 `POST /api/force-download` 路由
- [x] 1.2 路由处理逻辑：并行检查 CBBC 和 Warrant 的 `hasTodayCache()`（按今日日期文件名判断）
- [x] 1.3 缓存无效时调用 `forceDownloadCBBC()` 和 `forceDownloadWarrant()` 直接从 HKEX 下载（跳过内存缓存和本地文件 TTL）
- [x] 1.4 返回 `{ downloaded: boolean, message: string }`

## 2. 前端：API 函数

- [x] 2.1 `client/src/services/api.ts` 新增 `forceDownload()` 函数（POST /api/force-download）

## 3. 前端：强制下载按钮

- [x] 3.1 `App.tsx` 顶部栏新增"强制下载"按钮（位于"刷新数据"按钮左侧）
- [x] 3.2 按钮包含下载图标 + "强制下载"文字
- [x] 3.3 新增 downloading 状态管理
- [x] 3.4 点击后调用 `forceDownload()`，按钮进入 loading 状态
- [x] 3.5 `downloaded: true` 时自动调用 `refresh()` 刷新数据
- [x] 3.6 `downloaded: false` 时显示提示"今日数据已是最新"
- [x] 3.7 按钮无需选中正股也可用

## 4. 回归验证

- [x] 4.1 无缓存时点击按钮触发下载并自动刷新数据
- [x] 4.2 有缓存时点击按钮提示"今日数据已是最新"
- [x] 4.3 下载中按钮禁用不可重复点击
- [x] 4.4 未选正股时按钮仍可用
- [x] 4.5 现有"刷新数据"按钮功能不受影响
