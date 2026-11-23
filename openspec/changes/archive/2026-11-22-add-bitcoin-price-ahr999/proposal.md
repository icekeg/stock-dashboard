## 为什么

当前 Bitcoin AHR999 页面只展示历史日线，用户无法快速看到刷新时的最新 BTC 现价及其对应指标，也无法用自定义价格做敏感性观察。增加这两个轻量能力可以补足页面的即时观察和手动测算场景，同时保持历史曲线按完整 UTC 日更新的口径。

## 变更内容

- 在 AHR999 API 响应中增加刷新时获取的 BTCUSDT 最新现价及对应 AHR999 数值；不增加轮询，只有页面初次加载或点击“更新数据”时请求。
- 在 Bitcoin 页面增加最新价格卡片，展示价格、对应 AHR999、报价时间和数据来源；网络失败时沿用已有缓存并标记过期状态。
- 增加用户输入 BTC 价格的本地计算区域，按当前日线数据的 200 日均线和年龄拟合参数计算对应 AHR999，不写入历史缓存。
- 补充回归测试、API 类型和使用文档。

## 功能 (Capabilities)

### 新增功能

<!-- 无；本次是在已有 Bitcoin AHR999 能力上增加规范。 -->

### 修改功能

- `bitcoin-ahr999`: 增加刷新时最新现价/对应指标和自定义价格计算需求。

## 影响

- `server/src/services/bitcoinService.ts` 和 `/api/bitcoin/ahr999` 响应类型；调用 Binance 公共 ticker 接口，无需新 API Key。
- `client/src/pages/BitcoinPage.tsx`、Bitcoin API 客户端和共享计算函数调用。
- `scripts/regression.ts` 与 README/PROJECT_GUIDE.md。
- 不修改港股页面、港股 API、历史曲线数据格式的既有字段。
