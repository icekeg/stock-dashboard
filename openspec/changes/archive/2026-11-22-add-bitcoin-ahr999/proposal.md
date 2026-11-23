## 为什么

当前看板只分析港股 CBBC 和窝轮，用户需要在同一站点中查看独立的比特币 AHR999 日线曲线。该能力应复用现有部署和 ECharts 展示能力，但必须拥有独立的数据模型、缓存、API 和页面状态，避免改变港股统计结果。

## 变更内容

- 新增独立的“比特币 AHR999”业务分类和页面入口。
- 使用公开的 `ahr999-dataset` CSV 作为历史种子，并按其公开口径在本地自行计算 AHR999。
- 使用 Binance 公开 BTCUSDT 日线接口补充每日最新完整 UTC 日线，并回补最近 5 天修正。
- 新增后端 `/api/bitcoin/ahr999` 接口和独立 `data/bitcoin` 缓存。
- 新增 AHR999 ECharts 日线曲线、加载状态、数据日期、来源和过期提示。
- 不复用港股 `DerivativeProduct`、筛选器、历史月份、快照对比或港股统计函数。

## 功能 (Capabilities)

### 新增功能

- `bitcoin-ahr999`: 独立的比特币 AHR999 历史数据、每日更新、自行计算和页面曲线能力。

### 修改功能

<!-- 无；港股既有功能保持原有行为。 -->

## 影响

- 后端新增比特币数据服务、路由和 `data/bitcoin` 缓存目录。
- shared 新增 BTC 日线和 AHR999 类型及纯计算函数。
- 前端新增市场切换、Bitcoin 页面和 AHR999 图表组件。
- 依赖现有 axios、ECharts 和 Express，不新增付费 API 或 API Key。
- 使用 `ahr999-dataset` 数据时需在页面/文档中保留 CC BY 4.0 归属说明。
