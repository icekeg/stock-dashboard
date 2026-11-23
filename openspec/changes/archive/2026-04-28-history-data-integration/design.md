# Design: history-data-integration

## 技术决策

### D1：窝轮历史 ZIP 获取函数设计

**选择：** 在 `hkexService.ts` 中新增 `fetchWarrantHistory(month)` 函数，完全参照已有 `fetchCBBCHistory` 的实现模式。

**实现要点：**
- URL：`https://www.hkex.com.hk/eng/dwrc/download/DW${month}.zip`
- 下载用 `axios.get` + `arraybuffer` 响应类型 + 60s 超时
- 解压用 `AdmZip`，解压到 `data/cache/warrant_history_{month}/`
- 遍历解压目录中所有 `.csv` 文件，逐个用 `parseWarrantCSV(buffer)` 解析
- 缓存命中检查：目录存在且含 `.csv` 文件即为有效（永不过期）

**理由：** CBBC 历史已验证这套流程可靠。窝轮 CSV 格式与当日全量列表完全一致，`parseWarrantCSV` 可直接复用。

### D2：缓存服务扩展

**选择：** 在 `cacheService.ts` 中新增两个函数：
- `getWarrantHistoryCachePath(month)` → `data/cache/warrant_history_{month}/`
- `isWarrantHistoryCacheValid(month)` → 检查目录存在且含 `.csv` 文件

**理由：** 与 CBBC 历史缓存策略保持一致（永不过期），函数签名和实现模式对称。

### D3：历史数据返回全量 + 前端过滤

**选择：** 历史 API 返回该月份所有正股的全量数据，前端按 `underlying` 过滤。

**理由：**
- 历史数据缓存永不过期，同一月份不会重复下载
- 不同正股查询共享同一份缓存数据，避免按正股分别存储
- 与当日数据的处理模式一致（后端全量 → 前端过滤 + 分析）

### D4：useDerivativesData hook 扩展

**选择：** hook 新增 `dataMode` 和 `historyMonth` 参数：
- `dataMode === 'today'`：现有逻辑不变（`fetchCBBCList` + `fetchWarrantList`）
- `dataMode === 'history'`：并行调用 `fetchCBBCHistory(month)` + `fetchWarrantHistory(month)`，返回全量数据后按 `underlying` 过滤

**理由：** 下游筛选、分析、渲染逻辑完全不需要修改。history 模式只是换了数据源，产出的 `DerivativeProduct[]` 格式完全一致。

**注意：** history 模式的 API 返回全量数据（不含 `underlying` 参数），需要在前端过滤。response 格式与当日 API 一致（`{ data: DerivativeProduct[], stale: boolean, timestamp: string, dataDate: string }`）。

### D5：时间选择器 UI 设计

**选择：** 新增 `TimeSelector` 组件，水平排列按钮组：
- 第一个按钮："今日"（默认选中，高亮蓝色）
- 后续 12 个按钮：从当前月往回推 12 个月，展示为 "MM月"（如跨年则标注年份）
- 选中按钮高亮（蓝色背景），其他按钮为灰色/暗色
- 点击触发 `onModeChange(mode, month?)` 回调
- 横向可滚动（如按钮超出容器宽度）

**位置：** 放在顶部标题栏中，正股选择器右侧、刷新按钮左侧。

**理由：** 月份数量固定（13 个按钮），按钮组比下拉框更直观，一目了然可用时间范围。

### D6：历史模式下的加载状态

**选择：** 历史模式下不使用 `fetchLoadingStatus` 轮询（因为历史 API 没有全局加载状态追踪），改为简单的 loading spinner + "正在加载历史数据（MM月）..."消息。

**理由：** 历史数据加载是一次性的 ZIP 下载 + 解析，不需要细粒度的阶段状态追踪。缓存命中后几乎秒返。

### D7：历史 ZIP 内多日 CSV 的处理

**选择：** 与 CBBC 历史一致，合并 ZIP 内所有 CSV 的解析结果为一个大数组返回。

**说明：** 港交所历史 ZIP 内含多个 CSV，每个 CSV 是某交易日的快照。合并后的数据中可能包含重复的产品代码（同一只产品在不同日期的快照），前端按 maturityDate 分组统计时会自然区分。但对于产品列表弹框等场景，可能出现重复条目。

**MVP 策略：** 先合并全量返回，如果后续发现需要精确到某天的快照，再增加日期选择功能。
