## 为什么

当前项目的衍生品数据获取、图表统计和快照能力主要服务于浏览器看板。用户希望让本地第三方 Agent 能够通过 MCP 定时触发数据刷新、截取快照、查询图表数据和读取历史快照，从而实现日常自动化分析，而无需依赖浏览器页面人工操作。

## 变更内容

- 新增本地 stdio 模式 MCP Server，供第三方 Agent 作为子进程调用
- 提供 4 个 MCP tools：
  - `refresh_data`：强制从 HKEX 拉取最新 CBBC/窝轮数据
  - `take_snapshot`：为指定正股和图表类型截取当日快照，当日重复截取覆盖已有结果
  - `query_snapshot`：查询某只股票某个图表的历史快照数据
  - `get_chart_data`：在给定过滤条件下返回某只股票某个图表的实时统计数据
- MCP Server 不负责定时调度，定时逻辑由第三方 Agent/Automation 负责
- 将前端纯计算的 analytics 函数迁移到 shared 层，供前端和 MCP Server 共用
- 增加 MCP Server 的本地启动脚本和第三方 Agent 配置说明

## 功能 (Capabilities)

### 新增功能

- `mcp-server`: 本地 MCP Server 能力，包含数据刷新、快照截取、快照查询、实时图表数据查询等 tools

### 修改功能

- `market-analytics`: 图表统计计算从前端私有工具迁移为 shared 共享纯函数，保证 MCP Server 和浏览器看板使用一致的统计逻辑

## 影响

- 新增 `mcp-server/` workspace 或子项目
- 根 `package.json` workspace/scripts 需要增加 MCP Server 相关配置
- `client/src/utils/analytics.ts` 迁移或重导出到 `shared/analytics.ts`
- 前端现有 import 需要调整为 shared analytics
- MCP Server 复用 `server/src/services/hkexService.ts` 的缓存/下载能力
- MCP Server 复用 `data/snapshots/` 的每日唯一快照文件策略
