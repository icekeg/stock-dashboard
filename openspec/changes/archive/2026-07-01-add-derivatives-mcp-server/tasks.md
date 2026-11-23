# 任务清单

## 变更: add-derivatives-mcp-server

---

## 1. 共享统计计算

- [x] 1.1 将 `client/src/utils/analytics.ts` 的纯计算函数迁移到 `shared/analytics.ts`
- [x] 1.2 保留 `client/src/utils/analytics.ts` 作为 re-export 兼容层，确保前端 import 不失效
- [x] 1.3 验证前端现有图表统计逻辑仍使用同一套 shared 函数

## 2. MCP Server 项目结构

- [x] 2.1 新增 `mcp-server/` workspace，配置 `package.json`、`tsconfig.json`
- [x] 2.2 根 `package.json` 增加 `mcp-server` workspace 和 `dev:mcp`、`build:mcp`、`start:mcp` 脚本
- [x] 2.3 安装并配置 `@modelcontextprotocol/sdk` 依赖
- [x] 2.4 新增 MCP Server stdio 入口 `mcp-server/src/index.ts`

## 3. MCP 数据服务封装

- [x] 3.1 实现自动加载数据 helper：普通调用走缓存，必要时自动拉取 CBBC + 窝轮
- [x] 3.2 实现正股过滤和街货率过滤 helper
- [x] 3.3 实现 chartType 到 shared analytics 计算函数的分发 helper
- [x] 3.4 实现快照读写 helper，复用每日唯一文件名 `{chartType}_{underlying}_{YYYY-MM-DD}.json`

## 4. MCP Tools

- [x] 4.1 实现 `refresh_data` tool：支持 type=all/cbbc/warrant，强制刷新并返回产品数量
- [x] 4.2 实现 `get_chart_data` tool：自动加载数据，返回指定图表当前统计数据，不写快照
- [x] 4.3 实现 `take_snapshot` tool：自动加载数据，支持全部或指定 chartTypes，当日覆盖保存
- [x] 4.4 实现 `query_snapshot` tool：支持指定日期或最新快照查询
- [x] 4.5 为所有 tools 返回结构化成功/错误结果

## 5. 文档与配置示例

- [x] 5.1 新增 MCP Server README，说明本地 stdio 注册方式
- [x] 5.2 提供第三方 Agent 配置示例（command/args/cwd）
- [x] 5.3 说明 4 个 tools 的输入输出结构和典型定时调用流程

## 6. 验证

- [x] 6.1 构建 MCP Server 成功
- [x] 6.2 前端构建/类型检查不因 analytics 迁移而失败
- [x] 6.3 本地调用 `refresh_data` 成功返回产品数量
- [x] 6.4 本地调用 `get_chart_data` 可返回指定股票图表数据
- [x] 6.5 本地调用 `take_snapshot` 生成/覆盖当日快照文件
- [x] 6.6 本地调用 `query_snapshot` 可读取指定图表快照
