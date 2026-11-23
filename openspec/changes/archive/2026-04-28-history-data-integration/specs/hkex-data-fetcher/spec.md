# 增量规范: hkex-data-fetcher

## 变更: history-data-integration

### 需求:获取窝轮历史月度数据 [新增]

系统必须支持通过后端代理下载 HKEX 历史月度窝轮数据 ZIP 文件（`https://www.hkex.com.hk/eng/dwrc/download/DW{MM}.zip`），解压后解析 CSV 为 `DerivativeProduct[]`。下载后的 ZIP 和解压后的 CSV 必须缓存到本地（`data/cache/warrant_history_{MM}/`），禁止重复下载同一月份数据。实现必须参照已有 `fetchCBBCHistory` 的模式。

#### 场景:成功获取窝轮历史月度数据
- **当** 前端调用 `/api/warrant/history/{month}` 接口（month 为 01-12）
- **那么** 后端检查本地是否已有该月份缓存（`data/cache/warrant_history_{month}/` 目录存在且含 `.csv` 文件），如有则直接读取解析返回；如无则下载 DW{MM}.zip、解压到缓存目录、解析所有 CSV 并返回

#### 场景:窝轮历史缓存命中
- **当** `data/cache/warrant_history_{month}/` 目录存在且含至少一个 `.csv` 文件
- **那么** 系统必须直接从缓存目录读取所有 CSV 文件并用 `parseWarrantCSV` 解析，禁止重新下载 ZIP

#### 场景:窝轮历史缓存永不过期
- **当** 窝轮历史缓存目录已存在
- **那么** 系统禁止对历史缓存应用 TTL 过期策略，历史数据一旦下载即永久有效

#### 场景:请求无效月份
- **当** 前端请求的月份参数不在 01-12 范围内
- **那么** 系统必须返回 HTTP 400 错误

#### 场景:窝轮历史 ZIP 下载失败
- **当** HKEX 窝轮历史 ZIP 下载失败（超时或 HTTP 错误）
- **那么** 系统必须返回 HTTP 503 错误，错误消息中包含月份和失败原因
