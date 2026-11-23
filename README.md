# 港股衍生品分析看板

本项目用于分析港股牛熊证（CBBC）和窝轮（Warrant）数据，包含：

- React/Vite 前端看板
- Express 后端 API
- 本地文件缓存与图表快照
- 本地 stdio MCP Server，供第三方 Agent 调用

## 目录结构

```text
stock/
├── client/       # 前端看板
├── server/       # 后端 Express API
├── shared/       # 前后端及 MCP 共用类型/统计函数
├── mcp-server/   # 本地 MCP Server
├── data/         # 本地缓存与快照数据
└── openspec/     # OpenSpec 变更与规范
```

## 环境配置

根目录 `.env` 用于配置前后端端口：

```env
SERVER_PORT=3001
CLIENT_PORT=5173
```

如端口被占用，请修改 `.env` 后重新启动。

## 安装依赖

在项目根目录执行：

```powershell
cd e:\AI\cavas\openspec\stock
npm install
```

## 启动看板

### 同时启动前端和后端

```powershell
npm run dev
```

默认访问：

```text
http://localhost:5173
```

### 分别启动

后端：

```powershell
npm run dev:server
```

前端：

```powershell
npm run dev:client
```

## 生产构建

构建前端：

```powershell
npm run build
```

启动后端生产服务：

```powershell
npm run start
```

## MCP Server 使用

本项目提供本地 stdio 模式 MCP Server，供第三方 Agent 调用数据刷新、图表数据查询、快照截取和快照查询能力。

### 启动 MCP Server

在项目根目录：

```powershell
npm run start:mcp
```

开发模式：

```powershell
npm run dev:mcp
```

MCP Server 是 stdio 模式，不会监听 HTTP 端口。

### 第三方 Agent 配置示例

在第三方 Agent 的 MCP 配置中添加：

```json
{
  "mcpServers": {
    "hk-derivatives": {
      "command": "npm",
      "args": ["run", "start:mcp"],
      "cwd": "e:/AI/cavas/openspec/stock"
    }
  }
}
```

也可以使用 `npx tsx` 方式：

```json
{
  "mcpServers": {
    "hk-derivatives": {
      "command": "npx",
      "args": ["tsx", "mcp-server/src/index.ts"],
      "cwd": "e:/AI/cavas/openspec/stock"
    }
  }
}
```

### MCP Tools

| Tool | 用途 |
|------|------|
| `refresh_data` | 强制从 HKEX 拉取最新 CBBC/窝轮数据 |
| `get_chart_data` | 获取某只股票某个图表的实时统计数据 |
| `take_snapshot` | 截取某只股票一个或多个图表的当日快照 |
| `query_snapshot` | 查询某只股票某个图表的历史快照 |

支持的 `chartType`：

- `callprice`：回收价分布
- `strikeprice`：行权价分布
- `warrantlisting`：窝轮发行统计
- `cbbclisting`：牛熊证发行统计

快照策略：同一 `chartType + underlying + YYYY-MM-DD` 每天只保留一份，重复截取会覆盖当天已有快照。

### MCP 本地验证

```powershell
cd e:\AI\cavas\openspec\stock\mcp-server

npm run smoke -- refresh_data
npm run smoke -- get_chart_data 00700
npm run smoke -- take_snapshot 00700
npm run smoke -- query_snapshot 00700
```

## 数据缓存与快照

| 目录 | 说明 |
|------|------|
| `data/cache/` | HKEX CSV 缓存 |
| `data/snapshots/` | 图表快照 JSON 文件 |

快照文件命名格式：

```text
{chartType}_{underlying}_{YYYY-MM-DD}.json
```

示例：

```text
callprice_00700_2026-06-23.json
```

## 比特币 AHR999

顶部市场切换中的“比特币 AHR999”页面与港股统计完全独立，调用
`GET /api/bitcoin/ahr999` 返回按 UTC 日期升序排列的日线数据。页面只使用完整的
BTCUSDT UTC 日线，不包含当前尚未收盘的盘中值；首次访问会在 `data/bitcoin/`
保存原始收盘价和计算结果，后续请求回补最近 5 天并重新计算。

- 历史种子：[`ahr999-dataset`](https://ahr999.aix4u.com/datasets/ahr999.csv)，覆盖自 2017-08-17；
- 每日价格：Binance 公共 `BTCUSDT` `1d` K 线接口，无需 API Key 或付费权限；
- 计算口径：200 日简单移动平均与年龄拟合公式在本地自行计算，前 199 个点为空；
- 日期口径：UTC；网络更新失败时已有缓存会以 `stale: true` 返回；首次无缓存且远程源不可用返回 503；
- 归属：`ahr999-dataset` 数据按 CC BY 4.0 使用，页面和接口均标注该来源。

页面还会在初次加载或点击“更新数据”时显示 Binance BTCUSDT 最新现价及其对应 AHR999；不会定时轮询。用户可以在“输入价格计算 AHR999”区域填写任意正数，使用最新日线的 200 日均线和年龄拟合参数在浏览器本地计算结果，该输入不会修改历史缓存。

AHR999 图表同时绘制 BTCUSDT 日收盘价和 AHR999：左轴为 AHR999，右轴为美元价格；两条曲线共享 UTC 日期轴。底部时间滑块和图表内部缩放会同步调整日期范围，并按当前可见区间自动适配左右纵轴。

图表支持按不同 UTC 日期添加当天最高价或最低价标记，同一天的高低价可以同时标记。标记数据按日期从 Binance 日线接口懒加载并缓存，价格标记和对应 AHR999 会同时显示在双轴图表上；标记不修改历史曲线。

标记现在会保存到浏览器本地，刷新页面或重新启动应用后自动恢复。点击图表中的曲线或日期轴可以直接选中日期；添加标记后会在保持当前缩放跨度的情况下将新日期居中。每个标记只在 AHR999 曲线上显示一个点，价格和类型仍会在标记列表、Tooltip 与日期辅助线中显示。标记类型还支持输入指定日期的自定义 BTC 价格，并计算对应 AHR999；每个标记都可以单独删除。

数据源仅用于指标展示，不构成投资建议。

## 常用命令

```powershell
# 安装依赖
npm install

# 启动完整看板
npm run dev

# 仅启动后端
npm run dev:server

# 仅启动前端
npm run dev:client

# 构建前端
npm run build

# 启动 MCP Server
npm run start:mcp

# 构建/类型检查 MCP Server
npm run build:mcp

# 回归测试与 MCP 协议冒烟
npm test
npm run test:mcp-protocol
```

## 注意事项

- MCP Server 不负责定时任务，定时调度由第三方 Agent 或 Automation 负责。
- `get_chart_data` 和 `take_snapshot` 会自动加载数据；`refresh_data` 会强制跳过缓存重新下载。
- 本项目使用本地文件缓存，删除 `data/cache/` 或 `data/snapshots/` 会影响缓存和快照历史。

## 生产部署

生产环境先在项目根目录执行：

```powershell
npm install
npm run build
npm run build --workspace server
npm run start
```

后端生产入口会使用 `server/dist/server/src/index.js`，并从项目根目录读取 `.env`、`data/cache/` 和 `data/snapshots/`。`SERVER_PORT` 默认 3001；部署时应使用反向代理（例如 Nginx/IIS）把 `/api` 转发到后端端口，并把 `client/dist/` 作为静态文件目录托管。后端本身只提供 API，不直接托管前端静态文件。

验证生产服务：

```powershell
Invoke-WebRequest http://localhost:<SERVER_PORT>/api/health
```

应返回 HTTP 200 和 `{"status":"ok"}`。MCP 仍通过 `npm run start:mcp` 作为 stdio 子进程运行，不监听 HTTP 端口；诊断日志写入 stderr，stdout 保留给 JSON-RPC。
