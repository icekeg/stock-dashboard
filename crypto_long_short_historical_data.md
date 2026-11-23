# 比特币历史多空数据获取渠道与技术结论

> 整理日期：2026-11-22（Asia/Shanghai）  
> 目标：记录可用于获取 BTC 历史多空比及相关衍生品数据的交易所接口、数据平台、免费条件和技术限制。

## 一、结论概览

| 渠道 | 可否获取多空比 | 是否适合程序化 | 免费/授权情况 | 结论 |
|---|---:|---:|---|---|
| Bitget 官方 API | 可以 | 很适合 | 公开接口，无需 API Key | 推荐 |
| Gate.io 官方 API | 可以 | 很适合 | 公开接口，无需 API Key | 推荐，字段最完整 |
| CoinGlass | 网页可以；内部接口可返回数据 | 官方 API 通常需要 Key | 网页可免费查看，API 通常需授权/套餐 | 适合人工查看或购买 API |
| CoinAnk | 网页可以 | 公开匿名 API 未确认 | 网页可查看，匿名接口测试返回 403 | 适合人工查看 |
| Coinalyze | 理论上可以 | 可以，但需 Key | API 返回 401，需注册 API Key | 需要授权后使用 |

如果目标是**免费、稳定、自动采集**，优先使用 Bitget 和 Gate.io 官方接口，再自行汇总多个交易所的数据。

## 二、Bitget 官方 API

### 请求地址

```text
GET https://api.bitget.com/api/v2/mix/market/account-long-short
```

示例：

```text
https://api.bitget.com/api/v2/mix/market/account-long-short?productType=USDT-FUTURES&symbol=BTCUSDT&period=1h&limit=1
```

### 实测返回

接口实测返回 HTTP 200，并直接返回 JSON。示例字段：

```json
{
  "code": "00000",
  "msg": "success",
  "data": [
    {
      "longAccountRatio": "0.8313",
      "shortAccountRatio": "0.1687",
      "longShortAccountRatio": "4.9276",
      "ts": "1795212000000"
    }
  ]
}
```

### 字段含义

- `longAccountRatio`：多头账户占比，例如 `0.8313` 表示 83.13%。
- `shortAccountRatio`：空头账户占比。
- `longShortAccountRatio`：多头账户数与空头账户数之比。
- `ts`：数据时间戳，单位为毫秒。

### 历史数据能力

支持周期参数，例如 `1m`、`5m`、`15m`、`30m`、`1h`、`4h`、`6h`、`12h`、`1d` 等，具体周期以 Bitget 当前文档为准。

实测中即使传入 `limit=1`，接口也可能返回多条历史记录，说明返回数量可能受服务端默认值或接口版本行为影响。生产代码应按实际返回长度处理，并用时间戳去重。

### 限制

- 该数据代表 Bitget 平台上的账户多空情况，不是全市场多空比。
- 这是账户口径，不等于持仓量口径或主动成交口径。
- 交易对和 `productType` 必须使用 Bitget 的参数格式，例如 `BTCUSDT` 和 `USDT-FUTURES`。

## 三、Gate.io 官方 API

### 请求地址

```text
GET https://api.gateio.ws/api/v4/futures/usdt/contract_stats
```

示例：

```text
https://api.gateio.ws/api/v4/futures/usdt/contract_stats?contract=BTC_USDT&interval=1h&limit=1
```

### 实测返回

接口实测返回 HTTP 200，并直接返回 JSON：

```json
[
  {
    "time": 1795316400,
    "lsr_taker": 1.3743401118,
    "lsr_account": 1.4213678181,
    "top_lsr_account": 0.3488372093,
    "top_lsr_size": 1.0821599708,
    "long_users": 16377,
    "short_users": 11522,
    "open_interest_usd": 3219096609.98288,
    "long_liq_usd": 0,
    "short_liq_usd": 0,
    "last_funding_rate": "0.0000478"
  }
]
```

### 字段含义

- `lsr_account`：全体账户多空比。
- `lsr_taker`：主动成交多空比。
- `top_lsr_account`：头部账户多空比。
- `top_lsr_size`：头部账户持仓量多空比。
- `long_users`、`short_users`：多空账户数量。
- `open_interest_usd`：美元计价持仓量。
- `long_liq_usd`、`short_liq_usd`：多空爆仓金额。
- `last_funding_rate`：最近资金费率。
- `time`：Unix 时间戳，单位为秒。

### 历史数据能力

支持 `interval` 和 `limit` 参数，可按小时等周期读取历史序列。该接口特别适合一次采集多空比、持仓量、爆仓和资金费率。

### 限制

- 数据只代表 Gate.io USDT 永续合约市场。
- `lsr_account`、`lsr_taker`、`top_lsr_account` 和 `top_lsr_size` 的统计对象不同，不能混为同一个指标。
- 不同接口版本可能增加或调整字段，程序应允许未知字段存在。

## 四、CoinGlass

### 网页端

CoinGlass 的多空比页面可以正常访问并显示比特币及其他资产的多空数据：

```text
https://www.coinglass.com/LongShortRatio
```

网页适合查看：

- 全市场聚合多空比
- 各交易所多空比
- 多空账户比
- 多空持仓比
- 历史图表

### 技术测试结论

CoinGlass 网页使用的内部接口可以返回 `success`，例如：

```text
https://capi.coinglass.com/api/futures/longShortRate
https://capi.coinglass.com/api/futures/longShortChart
```

但返回数据经过加密，且请求需要网页端使用的请求头和客户端解密逻辑。它不是一个适合直接复制到脚本中的稳定公开接口。

CoinGlass 的开发者 API 通常需要 API Key，具体额度、历史范围和频率取决于当前套餐。

### 结论

- 免费网页查看：可以。
- 无 Key 直接稳定获取原始 JSON：不建议依赖。
- 程序化接入：应申请官方 API Key，或改用交易所官方接口自行聚合。

## 五、CoinAnk

### 网页端

CoinAnk 的相关页面可以正常加载：

```text
https://coinank.com/longshort/realtime
https://coinank.com/longshort/longShortPersonRatio
```

网页可查看多空比、交易所对比和其他衍生品指标。

### 技术测试结论

CoinAnk 前端使用的接口包括：

```text
/api/longshort/top
/api/longshort/buySell
/api/longshort/realtimeAll
/api/longshort/all
/api/longshort/longShortRatio
```

直接对生产 API 匿名请求时，实测返回类似：

```json
{
  "success": false,
  "code": "403",
  "msg": "system error "
}
```

因此，虽然网页端确实能够展示多空比，但目前不能把这些接口视为稳定、公开、无需授权的采集接口。接口可能需要前端会话、特定参数、请求签名或其他访问条件。

### 结论

- 免费网页查看：可以。
- 匿名 API 直接采集：本次测试未通过。
- 稳定程序化接入：需要确认官方 API 或商业授权。

## 六、Coinalyze

### 网页和 API 测试

相关页面：

```text
https://coinalyze.net/bitcoin/long-short-ratio/
```

官方 API 请求在未提供有效 Key 时返回：

```json
{
  "message": "Invalid/Missing API key"
}
```

HTTP 状态为 `401`。网页请求在当前测试环境还遇到 Cloudflare `403`。

### 结论

- API 具备获取多空比的能力。
- 必须注册并使用有效 API Key。
- 免费额度、历史范围和请求频率应以 Coinalyze 当前账户套餐为准。

## 七、指标口径说明

“多空比”不是单一指标，至少包含以下几类：

| 口径 | 常见字段 | 含义 |
|---|---|---|
| 账户多空比 | `longShortAccountRatio`、`lsr_account` | 多头账户数 / 空头账户数 |
| 主动成交多空比 | `lsr_taker` | 主动买入成交与主动卖出成交的比例 |
| 持仓量多空比 | `top_lsr_size` 等 | 多头持仓量 / 空头持仓量 |
| 头部账户多空比 | `top_lsr_account` | 大户或头部账户的账户多空比 |
| 全市场聚合多空比 | 聚合平台指标 | 多个交易所数据经过平台汇总后的指标 |

例如，Bitget 的 `longShortAccountRatio=4.9276` 与 Gate.io 的 `lsr_account=1.4214` 不能直接比较，因为两者的统计样本、交易所范围和统计时间可能不同。

## 八、历史数据采集建议

### 方案 A：免费、稳定、可控

1. 每小时调用 Bitget 接口。
2. 每小时调用 Gate.io 接口。
3. 将原始 JSON 和采集时间一起保存。
4. 以交易所、交易对、周期、指标口径建立唯一键。
5. 后续自行计算交易所平均值或加权聚合值。

### 方案 B：直接使用聚合平台

适合人工分析或已经购买 API 套餐的情况：

- CoinGlass：聚合范围广，但 API 通常需要 Key。
- CoinAnk：网页指标丰富，但匿名接口访问限制明显。
- Coinalyze：API 可用，但需要 Key。

### 建议保存的原始字段

```text
exchange
symbol
product_type
interval
metric_type
long_ratio
short_ratio
long_short_ratio
open_interest
long_liquidation
short_liquidation
funding_rate
timestamp
collected_at
```

## 九、生产使用时的注意事项

- 保存原始响应，避免只保存计算后的比值。
- 统一时间戳为 UTC，再按需要转换为北京时间。
- 处理接口限频、超时、空数据和重复数据。
- 不要将不同口径的多空比混合到同一列。
- 记录接口版本和请求参数，便于回溯历史数据。
- 不要依赖 CoinGlass、CoinAnk 网页端的内部接口作为长期稳定 API；网页内部接口可能随前端版本变化。
- 交易所多空比只能代表对应交易所，不能直接称为全市场多空比。

## 十、最终建议

当前最可靠的免费组合是：

```text
Bitget 官方 API + Gate.io 官方 API
```

其中：

- Bitget 适合获取账户多空比历史序列。
- Gate.io 一个接口即可同时获取账户多空比、主动成交多空比、头部账户多空比、持仓量、爆仓量和资金费率。
- 如果需要全市场聚合结果，应使用 CoinGlass、CoinAnk 等平台的网页或正式 API，并明确其授权和套餐限制。
