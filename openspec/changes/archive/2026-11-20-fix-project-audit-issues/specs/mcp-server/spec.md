## MODIFIED Requirements

### 需求:本地 MCP Server 启动
MCP Server 必须使用 stdio transport，stdout 只能输出 JSON-RPC 协议消息；服务层的诊断日志必须输出到 stderr。

#### 场景:initialize 输出纯净
- **当** MCP 客户端发送 initialize 请求
- **那么** 客户端必须能在 stdout 中解析单一 JSON-RPC 响应，且不包含 CSV 表头或缓存诊断日志

### 需求:截取图表快照 tool
MCP 快照默认日期必须使用 Asia/Hong_Kong 的日期函数，并且快照路径必须受固定目录约束。

#### 场景:默认日期快照
- **当** 未传 date 调用 `take_snapshot`
- **那么** 生成文件名必须使用香港当地 `YYYY-MM-DD`，并覆盖同日同图表同正股文件
