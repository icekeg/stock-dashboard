## 技术决策

### D1: API 端点设计

**决策**：新增 `POST /api/force-download` 端点。无请求参数（下载所有类型：CBBC + Warrant）。返回 `{ downloaded: boolean, message: string }`。

**理由**：POST 语义表示"执行动作"。一次性下载所有类型避免多次点击。

### D2: 缓存判重逻辑

**决策**：后端收到请求后，使用 `hasTodayCache(type)` 检查是否存在**今天日期**的缓存文件（文件名格式 `{type}_{YYYY-MM-DD}.csv`）。如果 CBBC 和 Warrant 今天的文件都存在 → 返回 `{ downloaded: false, message: "今日数据已是最新" }`。如果任一不存在 → 执行下载 → 返回 `{ downloaded: true, message: "下载完成" }`。

**不使用 `isCacheValid()`（TTL 机制）**：TTL 是 2 天有效期，会导致昨天/前天的缓存仍判定为有效，无法在新交易日触发下载。

**理由**：用户需求"如果本地已经存在相同文件则不作操作"——"相同文件"指的是今天日期的缓存。

### D3: 按钮位置

**决策**：放在页面最顶端的顶部栏，位于"刷新数据"按钮左侧。图标使用下载箭头（↓），文字"强制下载"。

**理由**：用户明确要求"页面最顶端"。

### D4: 按钮交互状态

**决策**：
- 点击后按钮进入 loading 状态（显示 spinner + "下载中..."），禁用重复点击
- 下载完成后：如果 `downloaded: true` → 自动调用 `refresh()` 刷新看板数据
- 如果 `downloaded: false` → 显示 toast 提示"今日数据已是最新"
- 不需要选中正股也能使用（这是全局下载操作）

### D5: 强制下载函数

**决策**：新增 `forceDownloadCBBC()` 和 `forceDownloadWarrant()` 导出函数，直接调用 `fetchCSV(URL)` → `writeCache()` → 解析 → 更新内存缓存。完全跳过 `fetchCBBCList()` / `fetchWarrantList()` 的三层缓存（内存缓存 30min TTL + 本地文件 2天 TTL + 并发锁）。

**理由**：`fetchCBBCList()` 内部有内存缓存和 `isCacheValid()` TTL 判断，即使 `hasTodayCache` 返回 false，这些函数也可能直接返回旧缓存数据不触发真正的网络下载。强制下载必须绕过所有缓存层。
