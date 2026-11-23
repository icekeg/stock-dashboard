## 新增规范: chart-snapshot

### 需求: 图表快照保存

系统必须支持将回收价分布和行权价分布图表的当前分布统计数据保存为快照文件，持久化到后端文件系统。

#### 场景:保存快照
- **当** 前端调用 `POST /api/snapshots`，body 包含 chartType、underlying、timestamp、osPctMin、osPctMax、data 字段
- **那么** 系统必须将快照数据写入 `data/snapshots/{chartType}_{underlying}_{timestamp}.json` 文件，返回 `{ success: true, filename: "..." }`

#### 场景:快照目录自动创建
- **当** `data/snapshots/` 目录不存在
- **那么** 系统必须自动创建该目录

### 需求: 图表快照列表

系统必须支持按正股代码和图表类型查询已保存的快照列表。

#### 场景:查询快照列表
- **当** 前端调用 `GET /api/snapshots?chartType=X&underlying=Y`
- **那么** 系统必须扫描 `data/snapshots/` 目录，筛选匹配 chartType 和 underlying 的快照文件，返回文件名、时间戳、标签的数组（按时间倒序）

#### 场景:无快照时返回空数组
- **当** 指定的正股和图表类型没有任何快照
- **那么** 系统返回 `{ snapshots: [] }`

### 需求: 图表快照读取

系统必须支持读取指定快照文件的完整内容。

#### 场景:读取快照数据
- **当** 前端调用 `GET /api/snapshots/:filename`
- **那么** 系统必须读取对应文件并返回完整 JSON 内容

#### 场景:快照文件不存在
- **当** 请求的 filename 对应的文件不存在
- **那么** 系统必须返回 HTTP 404
