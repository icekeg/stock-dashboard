## 上下文

当前项目是前后端分离的港股衍生品看板：
- `server/` 使用 Express 提供 REST API，并通过 `hkexService.ts` 从 HKEX 拉取 CBBC/窝轮数据，具备内存缓存和文件缓存
- `client/` 使用 React 展示图表，并在 `client/src/utils/analytics.ts` 中完成图表统计计算
- `shared/` 当前主要提供类型定义
- 图表快照使用 `data/snapshots/`，文件名采用 `{chartType}_{underlying}_{YYYY-MM-DD}.json`，同日覆盖

目标是让本地第三方 Agent 通过 MCP stdio 调用项目能力。定时由 Agent 负责，MCP Server 只响应 tool call。

## 目标 / 非目标

**目标：**
- 提供本地 stdio MCP Server，支持第三方 Agent 启动子进程调用
- 暴露数据刷新、截取快照、查询快照、获取实时图表数据 4 类 tools
- tool 调用时自动确保数据已加载；只有 `refresh_data` 显式跳过缓存强制刷新
- 复用前端已有统计算法，保证 MCP 返回数据与页面图表一致
- 不暴露 MCP resources，仅提供 tools

**非目标：**
- MCP Server 不负责定时调度、告警推送或报告生成
- 不提供远程 SSE/HTTP MCP transport
- 不新增用户认证/权限系统（本地 stdio 使用）
- 不改变现有浏览器看板交互

## 决策

### 1. 使用独立 `mcp-server/` workspace

新增 `mcp-server/` 子项目，使用 `@modelcontextprotocol/sdk` 和 stdio transport。根 `package.json` 将 workspace 扩展为 `client/server/shared/mcp-server`，并提供 `dev:mcp`、`build:mcp`、`start:mcp` 脚本。

理由：本地第三方 Agent 通常通过命令启动 MCP Server 子进程，独立 workspace 更容易配置、构建和发布。

### 2. MCP tools 不走 Express HTTP

MCP Server 直接复用 `server/src/services/hkexService.ts` 获取数据、复用快照文件目录和 shared analytics 计算图表数据。

理由：避免要求用户先启动 Express 服务；MCP Server 自身即可完成数据加载与计算。

### 3. 将 analytics 迁移到 shared

`client/src/utils/analytics.ts` 中的纯计算函数迁移为 `shared/analytics.ts`。前端可继续通过原路径重导出，或直接改为从 shared 导入。

理由：MCP Server 需要与浏览器图表完全一致的统计数据，复制算法会带来漂移风险。

### 4. 自动加载数据

`take_snapshot` 和 `get_chart_data` 必须自动调用普通缓存路径加载 CBBC/窝轮数据；如果已有有效缓存则复用。`refresh_data` 才调用 force download，跳过缓存强制拉取。

### 5. chartType 范围

MCP Server 支持以下图表类型：
- `callprice`
- `strikeprice`
- `warrantlisting`
- `cbbclisting`

内部通过同一套过滤和 analytics 计算生成数据。

### 6. 快照保存策略

`take_snapshot` 复用当前每日唯一策略：同一 chartType + underlying + YYYY-MM-DD 只保留一份，当日重复截取覆盖已有结果。

## 风险 / 权衡

| 风险 | 缓解措施 |
|------|----------|
| server service 被 mcp-server 跨 workspace import，路径/编译可能复杂 | 使用 tsconfig path aliases 或相对路径，构建阶段验证 |
| analytics 迁移影响前端 import | 保留 `client/src/utils/analytics.ts` 作为 re-export 兼容层，降低改动面 |
| MCP tool 返回数据过大 | 默认只返回图表聚合数据，不返回原始产品列表 |
| HKEX 网络失败导致 tool 失败 | 返回结构化错误信息，由 Agent 决定重试策略 |
| 本地 stdio 无认证 | 仅本地使用，风险可接受；不开放远程端口 |

## 迁移计划

1. 新增 `shared/analytics.ts`，迁移纯计算函数
2. 保留/调整前端 analytics import，确保页面行为不变
3. 新增 `mcp-server/` workspace 和 MCP tool 实现
4. 增加 README 配置示例，说明第三方 Agent 侧如何注册 stdio MCP Server
5. 运行类型检查/构建，验证前端和 MCP Server 均可编译
