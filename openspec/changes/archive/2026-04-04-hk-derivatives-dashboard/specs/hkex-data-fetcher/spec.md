## ADDED Requirements

### 需求:获取CBBC完整列表

系统必须通过后端代理从 HKEX 端点 `https://www.hkex.com.hk/eng/cbbc/search/cbbcFullList.csv` 获取牛熊证完整列表 CSV 数据，并解析为标准化 `DerivativeProduct` 数组。系统必须正确处理 CSV 编码（支持 **UTF-16 LE（BOM: FF FE）**、UTF-8、Big5 自动检测），使用 **Tab/逗号分隔符自动检测**，使用字段名匹配而非位置索引解析列（HKEX 实际列名：`CBBC Code`、`UL`、`Bull/Bear`、`Strike Level`、`Call Level` 等）。

#### 场景:成功获取CBBC列表
- **当** 前端调用 `/api/cbbc/list` 接口
- **那么** 后端代理向 HKEX 端点请求 CSV 数据，解析并返回 JSON 格式的 `DerivativeProduct[]`，每条记录必须包含 code、name、type（bull/bear）、category（cbbc）、underlying、strikePrice、callPrice、maturityDate、outstandingQty、outstandingPct 字段

#### 场景:HKEX端点不可达时降级
- **当** HKEX CSV 端点请求失败（超时或 HTTP 错误）
- **那么** 系统必须返回本地缓存的最近一次有效数据，并在响应中附带 `stale: true` 标记和缓存数据的时间戳

#### 场景:首次请求无缓存且端点不可达
- **当** 本地无缓存数据且 HKEX 端点请求失败
- **那么** 系统必须返回 HTTP 503 错误，错误消息中包含失败原因

### 需求:获取窝轮完整列表

系统必须通过后端代理从 HKEX 端点 `https://www.hkex.com.hk/eng/dwrc/search/dwFullList.csv` 获取窝轮完整列表 CSV 数据，并解析为标准化 `DerivativeProduct` 数组。窝轮类型必须区分认购轮（call）和认沽轮（put）。CSV 格式与 CBBC 一致，使用 **UTF-16 LE 编码** 和 **Tab 分隔符**，列名为 `DW Code`、`UL`、`Call/Put` 等。

#### 场景:成功获取窝轮列表
- **当** 前端调用 `/api/warrant/list` 接口
- **那么** 后端代理向 HKEX 端点请求 CSV 数据，解析并返回 JSON 格式的 `DerivativeProduct[]`，每条记录必须包含 code、name、type（call/put）、category（warrant）、underlying、strikePrice、maturityDate、outstandingQty、outstandingPct、entitlementRatio 字段

#### 场景:窝轮端点降级处理
- **当** HKEX 窝轮 CSV 端点请求失败
- **那么** 行为与 CBBC 降级策略一致：优先返回缓存数据，无缓存时返回 HTTP 503

### 需求:按交易日缓存CSV数据

系统必须将从 HKEX 获取的 CSV 数据按交易日缓存到 `data/cache/` 目录。缓存文件名必须包含数据类型和日期（如 `cbbc_2026-04-03.csv`）。同一交易日内的重复请求必须直接读取缓存，禁止重复请求 HKEX 端点。

#### 场景:同一交易日命中缓存
- **当** 当日已成功获取过 CBBC/窝轮数据，前端再次请求
- **那么** 系统必须直接从本地缓存文件读取数据并返回，禁止向 HKEX 发起网络请求

#### 场景:跨交易日缓存过期
- **当** 本地缓存的数据日期早于当前交易日
- **那么** 系统必须重新从 HKEX 端点获取最新数据，成功后覆盖缓存文件

### 需求:获取CBBC历史月度数据

系统必须支持通过后端代理下载 HKEX 历史月度 CBBC 数据 ZIP 文件（`https://www.hkex.com.hk/eng/cbbc/download/CBBC{MM}.zip`），解压后解析 CSV 为 `DerivativeProduct[]`。下载后的 ZIP 和解压后的 CSV 必须缓存到本地，禁止重复下载同一月份数据。

#### 场景:成功获取历史月度数据
- **当** 前端调用 `/api/cbbc/history/{month}` 接口（month 为 01-12）
- **那么** 后端检查本地是否已有该月份缓存，如有则直接返回；如无则下载 ZIP、解压、解析 CSV 并缓存后返回

#### 场景:请求无效月份
- **当** 前端请求的月份参数不在 01-12 范围内
- **那么** 系统必须返回 HTTP 400 错误

### 需求:统一数据模型标准化

系统必须将 CBBC CSV 和 Warrant CSV 的不同字段名映射为统一的 `DerivativeProduct` 接口。数据解析过程中必须执行数据类型转换（字符串价格转数值、日期格式标准化为 YYYY-MM-DD）。解析失败的行必须跳过并记录警告日志，禁止因单行解析错误导致整个请求失败。

**编码与格式处理**：
- 系统必须通过 BOM 检测自动识别文件编码：`FF FE` → UTF-16 LE、`FE FF` → UTF-16 BE、`EF BB BF` → UTF-8 BOM，无 BOM 时尝试 UTF-8 后降级 Big5
- 系统必须自动检测分隔符（统计前几行中 Tab 和逗号的出现次数，取多者），HKEX 实际使用 Tab 分隔
- 系统必须跳过 CSV 开头的说明行（如 "Updated: ..."），通过检测包含 `CBBC Code` / `DW Code` / `stock code` 的行来定位真正的表头行

**列名匹配策略**：
- 系统使用两轮匹配：第一轮精确匹配（trim + 忽略大小写后完全相等），第二轮部分匹配（includes）
- 长度 ≤ 2 的 pattern（如 `UL`）仅做精确匹配，避免误匹配到包含该子串的其他列名（如 `Bull/Bear`）

#### 场景:CBBC字段映射
- **当** 解析 CBBC CSV 数据
- **那么** 系统必须将 HKEX CSV 中的 `Bull/Bear` 列映射为 type 字段的 "bull"/"bear" 值，`Strike Level` 列映射为 strikePrice，`Call Level` 列映射为 callPrice，`Maturity` 列映射为 maturityDate，`UL` 列映射为 underlying，`CBBC Code` 列映射为 code，`Closing Price` 列映射为 lastPrice，`T/O` 列映射为 turnover，`Entitlement Ratio` 列映射为 entitlementRatio

#### 场景:窝轮字段映射
- **当** 解析 Warrant CSV 数据
- **那么** 系统必须将 HKEX CSV 中的 `Call/Put` 列映射为 type 字段的 "call"/"put" 值，callPrice 字段必须为 undefined，`DW Code` 列映射为 code，`UL` 列映射为 underlying，`Closing Price` 列映射为 lastPrice，`T/O` 列映射为 turnover，`Entitlement Ratio` 列映射为 entitlementRatio

#### 场景:解析容错
- **当** CSV 中某行数据格式异常（如价格字段为非数值、日期格式错误）
- **那么** 系统必须跳过该行，在日志中记录警告（包含行号和错误原因），继续解析后续行

### 需求:按正股过滤数据

系统必须支持在后端 API 层按正股代码过滤数据。API 必须接受 `underlying` 查询参数，支持任意正股代码（如 HSI、00700、09988 等）。

#### 场景:按指定正股过滤
- **当** 前端调用 `/api/cbbc/list?underlying=00700`
- **那么** 系统必须仅返回 underlying 字段为 "00700" 的记录

#### 场景:按恒指过滤
- **当** 前端调用 `/api/cbbc/list?underlying=HSI`
- **那么** 系统必须仅返回 underlying 字段为 "HSI" 的记录

#### 场景:不传正股参数
- **当** 前端调用 `/api/cbbc/list` 不传 underlying 参数
- **那么** 系统必须默认返回所有正股的数据

### 需求:获取可用正股列表

系统必须提供 API 端点返回当前 CSV 数据中所有可用的正股代码列表，用于前端正股选择器的下拉选项。

#### 场景:获取正股列表
- **当** 前端调用 `/api/underlyings`
- **那么** 系统必须从已缓存的 CBBC 和 Warrant 数据中提取所有唯一的 underlying 值，返回去重后的正股代码数组，按产品数量降序排列

#### 场景:包含常用正股
- **当** 返回正股列表
- **那么** 列表中必须包含 HSI（恒生指数）、常见个股代码（如有），每个正股代码附带对应的产品数量统计

### 需求:并发请求安全（Promise复用）

系统必须确保当多个请求同时到达时（如前端 `Promise.all` 并发发送 CBBC 和 Warrant 请求），同一类型数据的加载操作不会被重复执行。系统必须使用 Promise 复用机制（并发锁）：第一个请求创建加载 Promise，后续并发请求复用同一个 Promise 等待结果，加载完成后释放锁。

#### 场景:并发请求复用Promise
- **当** 两个 `/api/cbbc/list` 请求几乎同时到达，且内存缓存未命中
- **那么** 系统仅发起一次 HKEX 下载或本地 CSV 读取操作，两个请求共享同一个加载 Promise 的结果

#### 场景:并发锁释放
- **当** 数据加载完成（无论成功或失败）
- **那么** 系统必须释放并发锁（将加载 Promise 置为 null），后续新请求可以正常触发新的加载流程

#### 场景:内存缓存命中时跳过并发锁
- **当** 内存缓存在有效期内（30 分钟）
- **那么** 系统必须直接返回内存缓存数据，不需要进入并发锁逻辑

### 需求:缓存服务异步文件IO

系统的缓存服务（`cacheService.ts`）所有文件操作必须使用异步 API（`fs/promises`），禁止在请求处理路径中使用同步文件操作（如 `readFileSync`、`statSync`、`writeFileSync`、`readdirSync`），以避免读写 3-6MB CSV 文件时阻塞 Node.js 事件循环导致所有请求无法响应。

#### 场景:异步读取缓存
- **当** 读取本地缓存 CSV 文件
- **那么** 系统必须使用 `fs.readFile`（`fs/promises`）异步读取，不阻塞事件循环

#### 场景:异步写入缓存
- **当** 将下载的 CSV 数据写入本地缓存
- **那么** 系统必须使用 `fs.writeFile`（`fs/promises`）异步写入

#### 场景:异步检查文件状态
- **当** 检查缓存文件修改时间以判断有效期
- **那么** 系统必须使用 `fs.stat`（`fs/promises`）异步获取文件状态

### 需求:API路由级超时保护

CBBC 和 Warrant 的 list 路由必须设置路由级超时保护（35 秒，略大于 HKEX 请求的 30 秒 timeout），防止请求无限挂起导致前端卡死。超时后主动返回错误响应而非让前端无限等待。

#### 场景:请求在超时前完成
- **当** 后端在 35 秒内成功获取数据
- **那么** 系统正常返回数据，清除超时定时器

#### 场景:请求超时
- **当** 后端处理超过 35 秒仍未完成
- **那么** 系统必须返回 HTTP 504 错误，错误消息中包含友好提示（如"数据加载超时，请稍后重试"）

#### 场景:超时后原始请求完成
- **当** 超时定时器已触发并返回 504 响应后，原始数据加载操作最终完成
- **那么** 系统必须检查响应是否已发送（`res.headersSent`），若已发送则丢弃结果，避免重复响应

### 需求:CSV解析前事件循环让出

系统在调用同步 CSV 解析函数（`parseCBBCcsv` / `parseWarrantCSV`）前必须通过 `setImmediate()` 让出事件循环。由于 CBBC 和 Warrant 使用独立的并发锁，两个 CSV 解析可能几乎同时执行，解析数千至上万行 CSV 的同步操作会连续阻塞事件循环，导致已就绪的 HTTP 响应无法发出、页面表现为卡死。

#### 场景:本地缓存命中时解析不阻塞响应
- **当** CBBC 和 Warrant 都从本地 CSV 缓存加载，两个解析操作几乎同时开始
- **那么** 系统必须在每次调用 `parseCBBCcsv()` / `parseWarrantCSV()` 前执行 `await new Promise(resolve => setImmediate(resolve))`，让出事件循环使待发送的 HTTP 响应得以处理

#### 场景:让出不影响解析正确性
- **当** 事件循环让出后恢复执行
- **那么** CSV 解析结果必须与不让出时完全一致，让出仅影响时序不影响数据

### 需求:数据加载状态追踪API

系统必须维护一个全局加载状态对象，实时记录 CBBC 和 Warrant 的加载阶段，并通过 HTTP 端点暴露给前端用于进度显示。

**加载阶段枚举**：`idle` → `checking-cache` → `reading-local` → `parsing` → `downloading` → `done` / `error`

#### 场景:获取加载状态
- **当** 前端调用 `GET /api/loading-status`
- **那么** 系统必须返回 JSON 对象，包含 `cbbc`（加载阶段字符串）、`warrant`（加载阶段字符串）、`cbbcDetail`（可选描述）、`warrantDetail`（可选描述）四个字段

#### 场景:加载过程中状态实时更新
- **当** 后端正在加载 CBBC 数据，从检查缓存 → 读取本地文件 → 解析 CSV
- **那么** 每个阶段切换时系统必须立即更新全局状态对象，使下一次 `/api/loading-status` 查询能返回最新阶段

#### 场景:加载完成后状态归位
- **当** CBBC 或 Warrant 数据加载成功
- **那么** 对应字段状态必须设为 `done`，并在 `detail` 中记录成功信息（如记录数）

#### 场景:加载失败时状态记录错误
- **当** CBBC 或 Warrant 数据加载失败
- **那么** 对应字段状态必须设为 `error`，并在 `detail` 中记录错误原因

### 需求:路由响应时间日志

CBBC 和 Warrant 的 list 路由必须记录每次请求的性能日志，用于诊断响应延迟问题。

#### 场景:正常请求性能日志
- **当** 一个 CBBC/Warrant list 请求成功返回
- **那么** 系统必须在控制台输出一行日志，包含：数据加载耗时（ms）、总响应耗时（ms）、返回记录数
