## 增量规范: hkex-data-fetcher

### 修改需求: 按交易日缓存CSV数据

追加场景：

#### 场景:强制下载API检查当天缓存
- **当** 前端调用 `POST /api/force-download`
- **那么** 系统必须检查是否存在今天日期（YYYY-MM-DD）的 CBBC 和 Warrant 缓存文件（文件名格式 `{type}_{今日日期}.csv`）；如果两者今日文件都存在，返回 `{ downloaded: false, message: "今日数据已是最新" }`；如果任一今日文件不存在，执行从港交所下载并写入缓存，返回 `{ downloaded: true, message: "下载完成" }`

#### 场景:强制下载不重复下载已有文件
- **当** CBBC 和 Warrant 今天日期的缓存文件都已存在
- **那么** 系统禁止重新下载，直接返回"已是最新"；不使用 TTL 有效期判断，严格按文件名中的日期匹配
