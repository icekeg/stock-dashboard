# 港股衍生品分析看板：工程审计与使用指南

## 工程作用

这是一个面向港股牛熊证（CBBC）和窝轮（Warrant）的本地分析看板。系统从 HKEX 下载公开 CSV，解析成统一的 `DerivativeProduct`，按正股筛选后计算数量、街货值、到期分布、回收价/行权价分布和上市日期分布，并在 React 页面中用 ECharts 展示。

工程同时提供：

- Express API：数据加载、历史月度数据、缓存日期、缓存快照和图表快照接口；
- 本地文件缓存：`data/cache/` 保存日常 CSV，`data/cache/*_history_MM/` 保存历史月度解压数据；
- 图表快照：`data/snapshots/` 保存 JSON；
- stdio MCP Server：提供 `refresh_data`、`get_chart_data`、`take_snapshot`、`query_snapshot` 四个工具；
- 独立 Bitcoin 页面：从公开历史种子和 Binance BTCUSDT 日线计算 AHR999；
- OpenSpec 规范：`openspec/specs/` 和归档变更记录。

## 真实调用链

```text
用户输入正股代码
  -> client/src/hooks/useDerivativesData.ts
  -> client/src/services/api.ts
  -> /api/cbbc/list 与 /api/warrant/list
  -> server/src/services/hkexService.ts
  -> 内存缓存 -> data/cache/*.csv -> HKEX CSV
  -> server/src/services/csvParser.ts
  -> client/src/utils/filter.ts + shared/analytics.ts
  -> ECharts 图表、产品明细弹窗、data/snapshots/*.json
```

Bitcoin 页面使用独立调用链，不进入港股 Hook 或统计函数：

```text
Bitcoin 页面
  -> client/src/services/api.ts::fetchAhr999
  -> GET /api/bitcoin/ahr999
  -> server/src/services/bitcoinService.ts
  -> data/bitcoin/btc-closes.json + ahr999.json
  -> shared/bitcoin.ts::computeAhr999Series
  -> ECharts AHR999 日线曲线
```

历史模式改为调用 `/api/cbbc/history/:month` 和 `/api/warrant/history/:month`，后端从 HKEX 月度 ZIP 解压并缓存。MCP Server 复用 `hkexService` 和 `shared/analytics`，通过与 HTTP API 共用的 `snapshotStore` 保存 v2 快照及共享产品归档。

## 每日数据拉取机制

港股衍生品的每日刷新由 `mcp-server/scripts/daily-task.ts` 实现，但调度器不在仓库内。当前机器上已配置 Windows 任务计划 `\\Custom\\HK-Derivatives-Daily-Refresh`：每天 08:00（`+08:00`）在 `E:\\AI\\cavas\\openspec\\stock\\mcp-server` 目录执行 `npx tsx scripts/daily-task.ts`。任务计划的描述标明该任务为“交易日每天 8:00 执行”；仓库中没有对应的 XML、`schtasks` 命令或 CI 定时配置，因此迁移到其他机器时需要单独重建该任务。

脚本先用 `hongKongDayOfWeek` 和 `hongKongDateString` 跳过周末及代码内列出的 2026 年港交所公众假期。交易日执行以下调用链：

```text
daily-task.ts
  -> refreshData('all')
  -> forceDownloadCBBC() + forceDownloadWarrant()
  -> axios GET HKEX cbbcFullList.csv / dwFullList.csv
  -> 写入 data/cache/cbbc_YYYY-MM-DD.csv、warrant_YYYY-MM-DD.csv
  -> 解析并更新内存缓存
  -> takeSnapshot({ underlying: '00700' })
  -> 从同一批产品生成四类图表统计
  -> 写入 data/snapshots/products/ 共享产品归档
  -> 原子写入 data/snapshots/*_00700_YYYY-MM-DD.json（v2，包含归档引用）
```

这里的 `refreshData('all')` 会跳过内存缓存和本地文件 TTL，直接从 HKEX 下载两类 CSV；`takeSnapshot` 随后再次读取已更新的数据并覆盖当天同股票、同图表的快照。脚本在周末/假期以退出码 0 跳过，下载或快照失败以退出码 1 结束。

如果没有运行每日任务，页面访问仍可按需拉取：`GET /api/cbbc/list` 和 `GET /api/warrant/list` 走内存缓存（30 分钟）→ 本地 CSV（文件修改时间 2 天内）→ HKEX 下载；网络失败时会尝试使用过期 CSV。`POST /api/force-download` 是前端手动入口，但当前实现仅在当天 CBBC 或 Warrant 缓存缺失时下载。

### 旧格式快照修复

在工程根目录运行下列命令。默认只预演；加 `--apply` 后才备份并写入。可使用 `--underlying`、`--from`、`--to` 限定目标。

```powershell
npm run migrate:snapshot-products -- --underlying 00700 --from 2026-12-02 --to 2026-12-09
npm run migrate:snapshot-products -- --underlying 00700 --from 2026-12-02 --to 2026-12-09 --apply
```

脚本按快照记录的源缓存日期（旧快照缺省为快照日期）读取产品，以原正股和街货率条件重算。只有统计一致才标记 `verified` 并关联归档；统计数据始终保留。缺少缓存标记 `missing`，统计不一致标记 `mismatch`。已处理的 `missing`/`mismatch` 与有效 v2 快照均跳过，避免全量重复迁移把有效历史明细降级。

原始文件和修复报告保存在 `data/snapshots/backups/repair-*/`，与缓存一起被 Git 忽略。回滚时按报告将备份 JSON 恢复到 `data/snapshots/` 对应文件名。现有有效 v2 归档在 CSV 删除后仍可独立读取。

MCP 保存的 `dataDates` 表示两类数据的实际来源日期；仅两者相同时填写 `sourceCacheDate`。手动保存 API 支持可选的 `dataDates` / `sourceCacheDate`，未提供来源时不以显示日期冒充来源日期。

## 目录职责

| 目录 | 职责 |
|---|---|
| `client/` | React 18 + Vite + Tailwind + ECharts 前端 |
| `server/` | Express API、HKEX 下载、CSV 解析、缓存和快照接口 |
| `shared/` | 前后端/MCP 共用类型和统计函数 |
| `mcp-server/` | 本地 stdio MCP 工具及示例 smoke 脚本 |
| `data/cache/` | 日常 CSV 与历史月度 CSV；当前被 `.gitignore` 忽略 |
| `data/snapshots/` | 图表快照 JSON |
| `openspec/` | 功能规范和归档变更 |

## 环境与启动

必需环境是 Node.js、npm 和网络访问 HKEX。依赖由根目录 workspaces 管理；运行 `npm install` 安装。当前工作区实际 `.env` 为 `SERVER_PORT=3101`、`CLIENT_PORT=5183`，README 中的 3001/5173 只是默认示例，使用时以 `.env` 为准。

开发模式：

```powershell
cd E:\AI\cavas\openspec\stock
npm install
npm run dev
```

前端访问 `http://localhost:<CLIENT_PORT>`，Vite 将 `/api` 代理到 `http://localhost:<SERVER_PORT>`。

分开启动：`npm run dev:server`、`npm run dev:client`。MCP 使用 `npm run start:mcp`；它是 stdio 子进程，不监听 HTTP 端口。

## 主要接口和产物

- `GET /api/cbbc/list?underlying=00700`、`GET /api/warrant/list?underlying=00700`：返回指定正股的当日数据；首次访问可能下载 HKEX CSV。
- `GET /api/cbbc/history/MM`、`GET /api/warrant/history/MM`：返回指定月份的历史数据。
- `POST /api/force-download`：仅当今天的两类缓存文件不齐时强制下载。
- `GET /api/cache-dates`、`GET /api/snapshot/YYYY-MM-DD`：供快照对比使用。
- `GET /api/bitcoin/ahr999`：返回 `date`、`close`、`ma200`、`ahr999` 日线序列，以及 `latestQuote`（最新 BTCUSDT 现价、对应 AHR999、报价时间和来源）、`stale`、`dataDate` 和来源信息。`refresh=1` 时刷新 ticker 报价。
- `POST /api/snapshots`、`GET /api/snapshots`、`GET /api/snapshots/:filename`：保存、列出和读取图表快照。
- MCP 的 `get_chart_data` 不保存快照；`take_snapshot` 按 `chartType_underlying_YYYY-MM-DD.json` 覆盖同日文件。

## 已验证结果

- `npm run build`（根目录，实际构建 client）：通过；Vite 提示产物约 1.3 MB，存在代码分包建议。
- `npm run build`（`server/`）：TypeScript 编译通过，但产物位于 `server/dist/server/src/index.js`。
- `npm run build`（`mcp-server/`）：类型检查通过。
- `npm run build:mcp`：MCP TypeScript 类型检查通过；`npm run test:mcp-protocol`：initialize JSON-RPC 冒烟通过。
- `npm run start`（`server/`）：失败，脚本寻找不存在的 `server/dist/index.js`。
- 直接运行编译产物可以监听端口，但 `/api/cache-dates` 返回 500，说明编译后 `__dirname` 相对路径仍指向错误目录。
- 用 `data/cache/cbbc_2026-11-18.csv` 和 `warrant_2026-11-18.csv` 实测解析得到 5,830 和 6,909 条产品；当前 Warrant CSV 的 `IV. (%)` 列没有被解析，样本 `impliedVolatility` 数量为 0，而 `delta` 可正常解析。
- 当前没有自动化测试脚本或测试目录；验证主要依赖构建、接口和样本解析检查。

## 实现问题（按优先级）

### 高优先级

1. **生产后端无法按文档启动，且编译后路径错误。** `server/tsconfig.json` 使用 `rootDir: ".."`，输出是 `server/dist/server/src/index.js`，但 `server/package.json` 的 start 脚本执行 `node dist/index.js`。即使改为直接执行嵌套产物，`server/src/index.ts` 中 `../../.env`、`../../data/cache`、`../../data/snapshots` 也会相对 `dist/server/src` 解析到错误位置。应统一输出布局，或改用基于项目根目录/配置项的绝对路径解析，并补充一次生产启动冒烟测试。
2. **MCP stdio 可能被普通日志污染。** `mcp-server` 复用了 `hkexService` 和 `csvParser`，其中大量 `console.log`（包括 CSV 表头检测）写到 stdout；stdio MCP 的 stdout 是 JSON-RPC 通道，工具调用时这些日志可能使客户端无法解析响应。所有诊断日志应写 stderr 或使用独立 logger。
3. **快照接口存在路径穿越和任意文件覆盖/读取风险。** `chartType`、`underlying` 和 `filename` 直接拼入 `path.join`，没有白名单或基目录约束。若 API 被局域网访问，恶意请求可尝试写入/读取 `data/snapshots` 之外的文件。应只允许固定 chartType、股票代码格式和日期格式，并用 `path.resolve` 后检查结果仍位于快照目录内；接口也应限制请求体大小。
4. **Warrant 的 IV 列映射失效。** 实际表头是 `IV. (%)`，但 `findColumnIndex(headers, 'implied volatility', 'iv')` 对长度为 2 的 `iv` 禁止部分匹配，因此 `impliedVolatility` 始终为空。应显式支持 `iv. (%)`/`iv (%)` 等表头，并用带样本值的解析测试覆盖。

### 中优先级

5. **单值整数价格会产生空分布。** `calcCallPriceDistribution` 和 `calcStrikePriceDistribution` 在 `min === max` 且为整数时令 `binEnd === binStart`，循环不生成任何 bin；只筛到一个产品时图表会显示“暂无数据”。应保证至少生成一个区间，例如令 `binEnd = binStart + binSize`。
6. **历史月份丢失年份。** `TimeSelector` 生成带年份的过去 12 个月，但状态和 API 只传 `MM`；跨年时两个同月无法区分，页面标题还使用当前年份。若历史 ZIP 的确按年份区分，应把 `YYYY-MM` 贯穿前端、路由、缓存和 HKEX URL；若后端只支持月份，则 UI 不应展示跨年重复月份。
7. **历史模式仍按今天过滤到期日。** `filterProducts` 在未显式设置起始日期时用当前 `today` 排除已到期产品；用户查看过去月份时，历史当时仍存续、但后来到期的产品会被错误删掉，导致历史卡片和图表不再代表所选月份。历史模式应使用该月的参考日期，或默认不做“今天以后”的过滤。
8. **收回价过滤会放过缺失收回价的 CBBC。** `filter.ts` 只有在 `callPrice !== undefined` 时才应用上下限；设置收回价范围时，缺少收回价的 CBBC 仍会保留。应明确将缺失值排除，或在界面说明该类数据不参与筛选。
9. **时间口径需要继续统一。** 日常 CSV 缓存、快照日期和交易日脚本当前使用 `Asia/Hong_Kong` 的 `hongKongDateString`；部分响应元数据仍使用 `toISOString()`，Bitcoin 日线则明确使用 UTC。后续扩展每日任务时应保持各数据源的时区口径一致，避免跨日边界出现日期错位。
10. **生产部署说明不完整。** 后端没有托管 `client/dist`，`npm run build` 只构建前端，API 也依赖反向代理；README 没有说明静态文件服务器、反向代理和生产端口配置。

### 低优先级/维护风险

11. `npm audit --omit=dev` 当前报告 14 个漏洞（5 moderate、8 high、1 critical），涉及 `axios`、`adm-zip`、MCP SDK、Express 依赖链和 ECharts。应先在锁文件分支升级并回归测试，尤其关注 `adm-zip` 的解压安全。
12. `cleanOldCacheFiles` 已实现但未调用；目前不会自动清理日常缓存，和“永久保留历史缓存”的规范一致，但死代码容易造成维护误解。
13. 没有测试脚本、接口契约测试或 CSV 回归样本测试，当前构建通过不能证明数据字段、快照安全和历史流程正确。

## 建议修复顺序

先修正编译输出/路径并加入生产启动检查，再处理 MCP stdout、快照路径校验和 IV 解析；随后修复单值分箱、历史年份和时区口径，最后补充 CSV/统计/API 回归测试并升级依赖。修复后至少验证：开发启动、生产启动、`/api/health`、两类列表、历史月份、快照读写、MCP initialize/tool call，以及单产品统计边界。

## 修复后的运行与验证说明

生产后端使用 `npm run build --workspace server` 后由 `npm run start` 启动，运行时路径固定解析到项目根目录；前端 `client/dist/` 需要由 Nginx/IIS 等静态文件服务器托管，并将 `/api` 反向代理到 `SERVER_PORT`。快照接口只接受固定图表类型、字母数字正股代码、规范日期和生成格式文件名，JSON 请求体限制为 1 MB。缓存、快照和 MCP 默认日期均按 `Asia/Hong_Kong` 计算。

回归验证命令：`npm test`、`npm run build`、`npm run build --workspace server`、`npm run build:mcp`。生产启动后请求 `/api/health`，并使用 MCP initialize/tool smoke 检查 stdio 输出纯净。

### Bitcoin 数据来源与口径

`/api/bitcoin/ahr999` 使用 [`ahr999-dataset`](https://ahr999.aix4u.com/datasets/ahr999.csv)
作为历史收盘价种子（数据覆盖自 2017-08-17），并使用 Binance 公共 BTCUSDT `1d`
K 线补充最近完整 UTC 日。两者均为公开读取接口，不需要 API Key 或付费权限。
应用只保存完整 UTC 日，不写入未收盘的当前日；AHR999 由本地按 200 日简单移动平均和
固定年龄拟合公式自行计算，前 199 日的 `ma200`/`ahr999` 为空。`data/bitcoin/`
保存 `btc-closes.json` 与 `ahr999.json`，更新失败时接口返回已有序列并设置 `stale: true`。

`ahr999-dataset` 数据按 CC BY 4.0 使用，页面和接口保留来源归属；Binance 数据来源也在
页面和 API 的 `sources` 字段中标注。Bitcoin 曲线粒度为每天一条，指标仅供观察，不构成投资建议。

AHR999 图表复用同一日线点中的 `close` 字段绘制 BTC 价格曲线，左侧纵轴为 AHR999，右侧纵轴为
BTC 价格。底部 slider 和图表内部滚轮/拖动缩放共享日期范围；缩放后两侧纵轴根据当前可见数据
重新计算并保留留白。Tooltip 会按日期同时显示 BTC 收盘价、AHR999 和 200 日均价。

用户可以选择任意已有 UTC 日线日期，添加当天真实最高价或最低价标记；同日的最高价和最低价
可以同时存在。页面通过 `GET /api/bitcoin/ahr999/ohlc?date=YYYY-MM-DD` 按需读取 Binance
日线 OHLC，并缓存到独立的 `data/bitcoin/btc-ohlc.json`。标记对应 AHR999 使用该日 `ma200`
和所选 high/low 价格计算，不写入正式历史序列；标记会参与缩放后的左右纵轴适配。

标记配置保存在浏览器 localStorage（key：`bitcoin-ahr999-markers-v1`），应用重启后会恢复并按最新
`ma200` 重新计算。点击图表日期会同步日期选择器，添加成功后会保留当前缩放跨度并将新标记日期居中。
每个标记只在 AHR999 曲线上显示一个点，价格和类型通过标记列表、Tooltip 与日期辅助线展示。
标记类型包括最高价、最低价和自定义价格；自定义价格只保存在本地标记，不会写入服务端历史数据。

页面的最新价格卡片只在初次加载或点击“更新数据”时请求 Binance ticker，不进行定时轮询；
网络异常时沿用最近报价并标记 `stale`。用户输入价格的 AHR999 在浏览器本地按共享公式计算，
不会写入 `data/bitcoin` 或改变历史曲线。
