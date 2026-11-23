## MODIFIED Requirements

### 需求:统一数据模型标准化
系统必须将 CBBC CSV 和 Warrant CSV 的不同字段名映射为统一的 `DerivativeProduct` 接口，并且 Warrant 的引伸波幅列匹配必须显式支持 `Implied Volatility`、`IV. (%)` 和 `IV (%)`；解析失败的行必须跳过并记录警告。

#### 场景:窝轮 IV. (%) 映射
- **当** Warrant CSV 表头包含 `IV. (%)` 或 `IV (%)`
- **那么** 对应产品的 `impliedVolatility` 必须解析为数值；缺失列时保持 `undefined`

### 需求:缓存服务异步文件IO
缓存服务在请求处理路径中的目录检查、历史缓存读取、CSV 读取和写入必须使用 `fs/promises`，禁止使用同步文件 API 阻塞事件循环。

#### 场景:历史缓存命中
- **当** 请求命中 CBBC 或 Warrant 历史缓存目录
- **那么** 系统必须异步读取目录和 CSV，再解析并返回结果

### 需求:按交易日缓存CSV数据
系统必须使用香港交易日日期生成日常缓存文件名，并永久保留已有历史缓存文件。

#### 场景:香港日期写入缓存
- **当** 写入日常 CSV 缓存
- **那么** 文件名中的日期必须是 Asia/Hong_Kong 的 `YYYY-MM-DD`
