## 技术决策

### D1: 快照存储位置和格式

**决策**：快照保存到 `data/snapshots/` 目录，文件格式为 JSON，文件名包含图表类型、正股代码和时间戳。

文件名格式：`{chartType}_{underlying}_{timestamp}.json`
- 例如：`callprice_00700_2026-05-28T14-30-00.json`
- 例如：`strikeprice_00700_2026-05-28T14-30-00.json`

**理由**：JSON 格式便于读写，文件名含完整标识便于按正股和图表类型筛选。

### D2: 快照数据内容

**决策**：快照 JSON 内容为：
```json
{
  "chartType": "callprice" | "strikeprice",
  "underlying": "00700",
  "timestamp": "2026-05-28T14:30:00.000Z",
  "label": "自动生成或用户输入的标签",
  "osPctMin": 0,
  "osPctMax": 100,
  "data": [...] // CallPriceDistributionItem[] 或 StrikePriceDistributionItem[]
}
```

**理由**：保存的是过滤后的分布统计结果（即图表直接消费的数据），不是原始产品列表。加载快照时直接渲染，无需重新计算。

### D3: 后端 API 设计

**决策**：新增 3 个端点：
1. `POST /api/snapshots` — 保存快照（body: 快照 JSON）
2. `GET /api/snapshots?chartType=X&underlying=Y` — 获取快照列表（按正股+图表类型筛选，返回元数据数组）
3. `GET /api/snapshots/:filename` — 读取具体快照文件内容

**理由**：列表只返回元数据（文件名、时间、标签），避免一次性加载所有快照数据。

### D4: 快照标签

**决策**：截取快照时自动生成标签，格式为"YYYY-MM-DD HH:mm"（取当前时间）。不需要用户手动输入。

**理由**：简化操作，一键截取。

### D5: UI 控件位置

**决策**：在每张图表的标题栏（CollapsibleChart 标题行）右侧区域或 checkbox 面板上方添加：
1. "📷 截取快照" 按钮
2. 下拉选择框（默认值"实时数据"，选项列表为历史快照按时间倒序）

选择"实时数据"时图表用 chartAnalytics 计算的数据，选择某个快照时图表用快照保存的 data 数组。

### D6: 图表数据源切换

**决策**：每张图表内部维护一个 `snapshotData` state。当 `snapshotData` 不为 null 时，图表使用 snapshotData 渲染；为 null 时使用 props 传入的实时数据。切换下拉选项控制这个 state。

**理由**：对图表组件改动最小，不影响外部数据流。
