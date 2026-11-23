## 新增需求

### 需求: 本地 MCP Server 启动
系统必须提供一个本地 stdio 模式 MCP Server，允许第三方 Agent 作为子进程启动并调用项目能力。

#### 场景:通过 stdio 启动 MCP Server
- **当** 第三方 Agent 使用配置的 command/args 启动 MCP Server
- **那么** MCP Server 必须通过 stdio transport 建立 MCP 连接，并注册可用 tools

#### 场景:不提供远程服务
- **当** MCP Server 启动
- **那么** 系统禁止默认监听 HTTP/SSE 远程端口

### 需求: 强制刷新数据 tool
系统必须提供 `refresh_data` tool，用于显式从 HKEX 拉取最新 CBBC 和/或窝轮数据。

#### 场景:刷新全部数据
- **当** Agent 调用 `refresh_data` 且 type 为 `all` 或未提供
- **那么** 系统必须跳过缓存并强制下载 CBBC 与窝轮最新数据，返回各自产品数量和刷新时间

#### 场景:刷新单类数据
- **当** Agent 调用 `refresh_data` 且 type 为 `cbbc` 或 `warrant`
- **那么** 系统必须只强制刷新对应类型数据，并返回产品数量和刷新时间

### 需求: 截取图表快照 tool
系统必须提供 `take_snapshot` tool，用于为指定正股截取一个或多个图表的当日快照。

#### 场景:截取全部图表快照
- **当** Agent 调用 `take_snapshot`，提供 underlying，未提供 chartTypes
- **那么** 系统必须自动加载数据，计算 `callprice`、`strikeprice`、`warrantlisting`、`cbbclisting` 四类图表数据，并写入当日快照文件

#### 场景:截取指定图表快照
- **当** Agent 调用 `take_snapshot`，提供 underlying 和 chartTypes
- **那么** 系统必须仅为指定 chartTypes 计算并保存快照

#### 场景:同日重复截取覆盖
- **当** 同一 underlying、chartType 在同一日期重复截取快照
- **那么** 系统必须覆盖 `data/snapshots/{chartType}_{underlying}_{YYYY-MM-DD}.json`，禁止创建多份同日快照

#### 场景:按街货率过滤后截取
- **当** Agent 调用 `take_snapshot` 并提供 osPctMin/osPctMax
- **那么** 系统必须仅使用 outstandingPct 落在区间内的产品计算图表数据

### 需求: 查询图表快照 tool
系统必须提供 `query_snapshot` tool，用于读取指定正股和图表类型的历史快照。

#### 场景:查询指定日期快照
- **当** Agent 调用 `query_snapshot`，提供 underlying、chartType、date
- **那么** 系统必须读取对应 `data/snapshots/{chartType}_{underlying}_{date}.json` 并返回完整快照内容

#### 场景:查询最新快照
- **当** Agent 调用 `query_snapshot`，提供 underlying 和 chartType，未提供 date
- **那么** 系统必须查找该正股和图表类型下日期最新的快照并返回

#### 场景:快照不存在
- **当** 请求的快照文件不存在
- **那么** 系统必须返回结构化错误，说明未找到对应快照

### 需求: 获取实时图表数据 tool
系统必须提供 `get_chart_data` tool，用于在不保存快照的情况下返回指定图表的当前统计数据。

#### 场景:获取当前图表数据
- **当** Agent 调用 `get_chart_data`，提供 underlying 和 chartType
- **那么** 系统必须自动加载数据，按 underlying 过滤并计算对应图表数据返回

#### 场景:按街货率过滤获取图表数据
- **当** Agent 调用 `get_chart_data` 并提供 osPctMin/osPctMax
- **那么** 系统必须仅使用 outstandingPct 落在区间内的产品计算图表数据

#### 场景:不保存快照
- **当** Agent 调用 `get_chart_data`
- **那么** 系统禁止写入 `data/snapshots/` 快照文件

### 需求: MCP 配置说明
系统必须提供第三方 Agent 注册本地 MCP Server 的配置说明。

#### 场景:查看配置示例
- **当** 用户查看 MCP Server 文档
- **那么** 文档必须展示 command、args、cwd 的 stdio 配置示例
