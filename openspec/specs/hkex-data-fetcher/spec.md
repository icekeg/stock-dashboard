# hkex-data-fetcher

## 目的

提供 HKEX（香港交易所）衍生品数据获取、解析、缓存和 API 服务层的规范，涵盖 CSV 数据下载、编码处理、字段映射、缓存策略、并发安全、性能优化等后端行为。

---
## 需求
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
系统必须使用香港交易日日期生成日常缓存文件名，并永久保留已有历史缓存文件。

#### 场景:香港日期写入缓存
- **当** 写入日常 CSV 缓存
- **那么** 文件名中的日期必须是 Asia/Hong_Kong 的 `YYYY-MM-DD`

### 需求:获取CBBC历史月度数据

系统必须支持通过后端代理下载 HKEX 历史月度 CBBC 数据 ZIP 文件（`https://www.hkex.com.hk/eng/cbbc/download/CBBC{MM}.zip`），解压后解析 CSV 为 `DerivativeProduct[]`。下载后的 ZIP 和解压后的 CSV 必须缓存到本地，禁止重复下载同一月份数据。

#### 场景:成功获取历史月度数据
- **当** 前端调用 `/api/cbbc/history/{month}` 接口（month 为 01-12）
- **那么** 后端检查本地是否已有该月份缓存，如有则直接返回；如无则下载 ZIP、解压、解析 CSV 并缓存后返回

#### 场景:请求无效月份
- **当** 前端请求的月份参数不在 01-12 范围内
- **那么** 系统必须返回 HTTP 400 错误

### 需求:获取窝轮历史月度数据

系统必须支持通过后端代理下载 HKEX 历史月度窝轮数据 ZIP 文件（`https://www.hkex.com.hk/eng/dwrc/download/DW{MM}.zip`），解压后解析 CSV 为 `DerivativeProduct[]`。下载后的 ZIP 和解压后的 CSV 必须缓存到本地（`data/cache/warrant_history_{MM}/`），禁止重复下载同一月份数据。实现必须参照已有 `fetchCBBCHistory` 的模式。

#### 场景:成功获取窝轮历史月度数据
- **当** 前端调用 `/api/warrant/history/{month}` 接口（month 为 01-12）
- **那么** 后端检查本地是否已有该月份缓存（`data/cache/warrant_history_{month}/` 目录存在且含 `.csv` 文件），如有则直接读取解析返回；如无则下载 DW{MM}.zip、解压到缓存目录、解析所有 CSV 并返回

#### 场景:窝轮历史缓存命中
- **当** `data/cache/warrant_history_{month}/` 目录存在且含至少一个 `.csv` 文件
- **那么** 系统必须直接从缓存目录读取所有 CSV 文件并用 `parseWarrantCSV` 解析，禁止重新下载 ZIP

#### 场景:窝轮历史缓存永不过期
- **当** 窝轮历史缓存目录已存在
- **那么** 系统禁止对历史缓存应用 TTL 过期策略，历史数据一旦下载即永久有效

#### 场景:请求无效月份（窝轮）
- **当** 前端请求的月份参数不在 01-12 范围内
- **那么** 系统必须返回 HTTP 400 错误

#### 场景:窝轮历史 ZIP 下载失败
- **当** HKEX 窝轮历史 ZIP 下载失败（超时或 HTTP 错误）
- **那么** 系统必须返回 HTTP 503 错误，错误消息中包含月份和失败原因

### 需求:统一数据模型标准化
系统必须将 CBBC CSV 和 Warrant CSV 的不同字段名映射为统一的 `DerivativeProduct` 接口，并且 Warrant 的引伸波幅列匹配必须显式支持 `Implied Volatility`、`IV. (%)` 和 `IV (%)`；解析失败的行必须跳过并记录警告。

#### 场景:窝轮 IV. (%) 映射
- **当** Warrant CSV 表头包含 `IV. (%)` 或 `IV (%)`
- **那么** 对应产品的 `impliedVolatility` 必须解析为数值；缺失列时保持 `undefined`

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
缓存服务在请求处理路径中的目录检查、历史缓存读取、CSV 读取和写入必须使用 `fs/promises`，禁止使用同步文件 API 阻塞事件循环。

#### 场景:历史缓存命中
- **当** 请求命中 CBBC 或 Warrant 历史缓存目录
- **那么** 系统必须异步读取目录和 CSV，再解析并返回结果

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

### 需求:后端服务启动

后端服务必须支持通过项目根目录 `.env` 文件配置端口，启动前检测端口占用，并在冲突时提供详细的排查指引。

#### 场景:从环境变量读取后端端口
- **当** 后端服务启动
- **那么** 系统必须从项目根目录 `.env` 文件读取 `SERVER_PORT` 作为监听端口，如果未配置则默认使用 3001

#### 场景:从环境变量读取前端端口用于CORS
- **当** 后端服务启动并配置 CORS
- **那么** 系统必须从 `.env` 读取 `CLIENT_PORT`，动态构造 CORS 允许的 origin 为 `http://localhost:{CLIENT_PORT}`，如果未配置则默认使用 5173

#### 场景:端口被占用时报错退出
- **当** 后端服务启动且目标端口已被其他进程占用
- **那么** 系统必须检测到 EADDRINUSE 错误，打印包含以下信息的报错消息：端口号、可能原因（其他项目占用/上次进程未关闭）、Windows 和 macOS 的排查命令（netstat/lsof）、建议修改 .env 使用其他端口；然后以 exit code 1 退出进程

#### 场景:端口未被占用时正常启动
- **当** 后端服务启动且目标端口可用
- **那么** 系统必须正常监听该端口并打印启动成功消息

