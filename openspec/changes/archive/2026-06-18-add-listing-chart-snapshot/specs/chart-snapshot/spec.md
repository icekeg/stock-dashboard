## 增量规范: chart-snapshot

### 修改需求: 图表快照保存

系统必须支持将回收价分布、行权价分布、窝轮发行统计、牛熊证发行统计图表的当前统计数据保存为快照文件，持久化到后端文件系统。每个图表类型 + 正股代码组合每天只保留一份快照，当天重复保存必须覆盖已有文件。

#### 场景:保存快照（每日唯一覆盖）
- **当** 前端调用 `POST /api/snapshots`，body 包含 chartType、underlying、timestamp（YYYY-MM-DD 格式日期字符串）、osPctMin、osPctMax、data 字段
- **那么** 系统必须将快照数据写入 `data/snapshots/{chartType}_{underlying}_{YYYY-MM-DD}.json` 文件，若文件已存在则覆盖，返回 `{ success: true, filename: "..." }`。chartType 支持的值包括：`callprice`、`strikeprice`、`warrantlisting`、`cbbclisting`

#### 场景:快照目录自动创建
- **当** `data/snapshots/` 目录不存在
- **那么** 系统必须自动创建该目录

#### 场景:不同股票快照独立存储
- **当** 用户为不同正股代码截取快照
- **那么** 系统必须按 underlying 区分文件名，不同股票的快照互不覆盖

### 修改需求: 图表快照列表

系统必须支持按正股代码和图表类型查询已保存的快照列表。

#### 场景:查询快照列表
- **当** 前端调用 `GET /api/snapshots?chartType=X&underlying=Y`
- **那么** 系统必须扫描 `data/snapshots/` 目录，筛选匹配 chartType 和 underlying 的快照文件，返回文件名、日期、标签的数组（按日期倒序）

#### 场景:无快照时返回空数组
- **当** 指定的正股和图表类型没有任何快照
- **那么** 系统返回 `{ snapshots: [] }`
