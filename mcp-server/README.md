# HK Derivatives MCP Server

本地 stdio 模式 MCP Server，供第三方 Agent 调用港股衍生品数据能力。

## 启动

在项目根目录执行：

```bash
npm run start:mcp
```

或在 `mcp-server` 目录执行：

```bash
npm run start
```

## 第三方 Agent 配置示例

不同 MCP 客户端配置文件位置不同，但核心字段一致：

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

也可以直接使用 `tsx`：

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

## Tools

### refresh_data

强制从 HKEX 拉取最新数据，跳过缓存。

输入：

```json
{
  "type": "all"
}
```

`type` 可选：`all`、`cbbc`、`warrant`，默认 `all`。

### get_chart_data

自动加载数据并返回指定图表当前统计数据，不保存快照。

输入：

```json
{
  "underlying": "00700",
  "chartType": "callprice",
  "osPctMin": 0,
  "osPctMax": 100
}
```

`chartType` 可选：`callprice`、`strikeprice`、`warrantlisting`、`cbbclisting`。

### take_snapshot

自动加载数据并截取当日快照。同一 `chartType + underlying + YYYY-MM-DD` 会覆盖已有文件。

输入：

```json
{
  "underlying": "00700",
  "chartTypes": ["callprice", "strikeprice"],
  "osPctMin": 0,
  "osPctMax": 100
}
```

不传 `chartTypes` 时默认截取全部四类图表。

一次调用只加载一批产品，统计数据和明细使用同一筛选集合。所有快照使用 v2 结构，引用 `data/snapshots/products/` 中的共享产品文件；四张图复用同一产品归档。产品归档先保存，再原子替换快照，避免自动任务写出仅有统计的旧格式文件。

### query_snapshot

查询某只股票某个图表的快照。未提供 `date` 时返回最新快照。

读取时解析并校验共享产品归档，返回 `products` 和 `detailsStatus`。旧格式返回 `legacy`，归档不可用返回 `unavailable`；不会用当前实时产品补充历史明细。旧快照的定向修复命令见根目录 `PROJECT_GUIDE.md`。

输入：

```json
{
  "underlying": "00700",
  "chartType": "callprice",
  "date": "2026-06-23"
}
```

## 典型定时流程

第三方 Agent 负责定时，例如每日开盘后：

1. 调用 `refresh_data` 强制刷新最新数据
2. 对关注股票调用 `take_snapshot`
3. 使用 `query_snapshot` 获取今日/历史快照
4. Agent 自行生成分析报告或通知

## 本地验证

```bash
cd mcp-server
npm run smoke -- get_chart_data 00700
npm run smoke -- take_snapshot 00700
npm run smoke -- query_snapshot 00700
```
