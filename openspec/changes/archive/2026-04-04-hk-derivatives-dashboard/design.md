## 上下文

这是一个全新项目（Greenfield），目标是构建一个港股衍生品（牛熊证/窝轮）分析看板。当前没有任何现有代码或基础设施。

用户是个人投资者，需要一个直观的 Web 工具来分析恒指相关牛熊证和窝轮的整体分布特征，包括活跃产品占比、街货量加权分析和到期分布曲线。先做 Web 版，后续考虑迁移至微信小程序。

### 关键约束

- HKEX CSV 数据为交易日盘后更新，非实时行情
- HKEX 数据端点存在跨域限制，前端无法直接 fetch
- CSV 数据使用 **UTF-16 LE 编码**（BOM: `FF FE`），需正确检测和解码
- CSV 数据使用 **Tab (`\t`) 分隔符**，非逗号分隔
- CSV 列名使用简写（如 `UL` 而非 `underlying`，`CBBC Code` 而非 `stock code`），需要灵活的列名匹配
- 首期聚焦恒生指数（HSI）相关衍生品
- 需要考虑后续微信小程序迁移的兼容性

## 目标 / 非目标

**目标：**

- 提供一个可视化分析平台，展示**用户指定正股**相关牛熊证/窝轮的聚合统计
- 支持按时间区间、价格区间、产品类型等多维度筛选
- 实现街货量加权占比（分母为全量未回收产品）、到期分布曲线（含到期窝轮/CBBC 街货总量和加权行权价 4 条折线）、回收价分布曲线、行权价分布曲线等核心分析指标
- 业务逻辑与 UI 解耦，便于后续小程序迁移
- 开发体验友好，支持热重载

**非目标：**

- 实时行情推送（HKEX 公开数据为盘后数据）
- 交易执行或下单功能
- 多用户系统或用户认证
- 移动端适配（首期仅 Web 桌面端）
- 数据持久化到数据库（首期使用内存 + CSV 缓存）

## 决策

### D1: 整体架构 — 前后端分离 + 轻量级 Node.js 代理

**选择**：React SPA + Express 后端代理

**替代方案**：
- *Next.js 全栈*：SSR 能力对纯数据看板无明显优势，增加复杂度
- *纯前端 + CORS 代理服务*：依赖第三方代理不稳定，数据安全性差
- *Python Flask 后端*：可行，但 Node.js 生态与 React 前端统一，降低维护成本

**理由**：
- Express 代理解决 HKEX 跨域问题，同时可缓存 CSV 减少重复请求
- 前后端分离架构便于后续将前端逻辑迁移至小程序
- 统一 TypeScript 技术栈，前后端共享类型定义

### D2: 前端技术栈 — React 18 + TypeScript + Vite + ECharts + TailwindCSS

**选择**：Vite 构建 + ECharts 图表 + TailwindCSS 样式

**替代方案**：
- *D3.js* 替代 ECharts：D3 灵活但学习曲线陡峭，ECharts 开箱即用且中文生态好
- *Ant Design Charts*：封装层级高但定制性差，ECharts 更灵活
- *CSS Modules*：可行但 TailwindCSS 开发效率更高

**理由**：
- ECharts 对金融图表（K 线、分布图、饼图）支持成熟，中文文档完善
- TailwindCSS 快速原型开发，不需要维护独立 CSS 文件
- Vite 热更新速度快，开发体验好

**UI 主题 — 夜间模式（Dark Mode）**：
- 全局采用深色背景（Slate 色系），减少屏幕亮度对眼睛的刺激，适合长时间盯盘分析
- 配色方案基于 TailwindCSS Slate 色阶：
  - 页面背景：`#0f172a`（Slate 900）
  - Header 背景：`#1e293b`（Slate 800）+ `#334155`（Slate 700）底边
  - 卡片/面板背景：`#1e293b`（Slate 800）+ `#334155`（Slate 700）边框
  - 输入框/按钮未选中：`#334155`（Slate 700）+ `#475569`（Slate 600）边框
  - 主文字：`#e2e8f0`（Slate 200）
  - 次文字：`#94a3b8`（Slate 400）
  - 辅助文字：`#64748b`（Slate 500）
- ECharts 图表：标题/标签/坐标轴/图例统一使用暗色系配色，tooltip 采用半透明深色背景，分割线使用 `#334155`，坐标轴线使用 `#475569`
- 业务色保持不变（牛证红、熊证蓝、认购橙、认沽紫），在深色背景上视觉对比度更佳

### D3: 数据获取策略 — 后端代理 + 本地文件缓存 + 内存缓存（两日有效）

**选择**：Express 后端代理 HKEX 请求，本地文件缓存 CSV，两日内不重复下载

**数据源端点**：
- CBBC 完整列表：`https://www.hkex.com.hk/eng/cbbc/search/cbbcFullList.csv`
- 窝轮完整列表：`https://www.hkex.com.hk/eng/dwrc/search/dwFullList.csv`
- CBBC 历史月度数据：`https://www.hkex.com.hk/eng/cbbc/download/CBBC{MM}.zip`（ZIP 内含 CSV）

**四级数据加载策略**（解决查询卡死问题）：

| 优先级 | 数据来源 | 条件 | 响应速度 |
|--------|---------|------|---------|
| 1️⃣ | 内存缓存 | 30 分钟内有效 | < 1ms |
| 2️⃣ | 本地 CSV 文件 | 两日（48 小时）内有效 | ~ 100ms |
| 3️⃣ | HKEX 下载 | 本地无有效缓存时 | 5-30s |
| 4️⃣ | 过期本地 CSV（降级） | HKEX 不可达时 | ~ 100ms（标记 stale） |

**并发安全**：
- **并发锁（Promise 复用）**：当多个请求同时到达（如前端 `Promise.all` 并发 CBBC + Warrant），第一个请求开始加载数据，后续请求复用同一个 Promise，避免重复下载和 CSV 解析
- **异步文件 IO**：缓存服务使用 `fs/promises` 异步 API（`readFile`/`writeFile`/`stat`/`readdir`），避免同步 IO 阻塞 Node.js 事件循环

**事件循环让出**：
- CSV 解析（`parseCBBCcsv`/`parseWarrantCSV`）是同步 CPU 密集操作，解析前通过 `setImmediate()` 让出事件循环，避免两个大型 CSV 的同步解析连续阻塞（5661+7680 条记录的字符串遍历和正则匹配）

**路由级超时保护**：
- CBBC 和 Warrant list 路由设置 **35s 超时**（略大于 HKEX 请求的 30s timeout），超时后主动返回 HTTP 504，防止前端无限挂起

**加载状态追踪**：
- 后端 `hkexService.ts` 维护全局 `loadingStatus` 对象，在每个阶段（checking-cache → reading-local → parsing → downloading → done/error）更新状态
- 新增 `/api/loading-status` 端点，返回 CBBC 和 Warrant 的当前加载阶段及详情文本
- 前端每 500ms 轮询该端点，将后端进度映射为用户可见的 UI 消息

**前端请求超时**：
- axios 数据请求设置 **40s 超时**（比后端路由超时 35s 略大，确保能收到后端的 504 响应而非 axios 自行断开）
- 状态轮询请求设置 **3s 超时**（轻量请求，快速失败不影响主流程）

**缓存策略**：
- CSV 下载后保存到 `data/cache/` 目录（文件名含日期戳，如 `cbbc_2026-04-04.csv`）
- **本地文件缓存有效期：两日（48 小时）**，基于文件修改时间判断，两日内不重复下载
- **内存缓存有效期：30 分钟**，解析后的产品数据缓存在内存中，避免重复解析 CSV
- 服务重启后首次请求优先从本地 CSV 文件读取（而非重新下载），解析后写入内存缓存
- 自动清理过期文件：每次写入新缓存时只保留最近 3 个文件
- 历史月度 ZIP 下载后解压缓存，不重复下载

**替代方案**：
- *直接前端 fetch + CORS 代理*：第三方代理不稳定，且无法缓存
- *数据库存储*：SQLite/PostgreSQL 增加运维成本，首期不必要
- *定时任务预拉取*：增加复杂度，按需拉取 + 缓存已足够
- *按交易日缓存（原方案）*：每个交易日首次请求必须等待 HKEX 下载（5-30s），导致查询卡死
- *同步文件 IO（原方案）*：`readFileSync` 阻塞事件循环，并发请求时整个服务无响应

### D4: 数据模型 — 统一标准化结构

**选择**：将 CBBC 和 Warrant 的 CSV 字段标准化为统一 TypeScript 接口

```
DerivativeProduct {
  code: string           // 产品代码（如 "69001"）
  name: string           // 产品名称
  type: "bull" | "bear" | "call" | "put"  // 牛证/熊证/认购轮/认沽轮
  category: "cbbc" | "warrant"
  underlying: string     // 正股代码（如 "HSI"）
  issuer: string         // 发行商
  strikePrice: number    // 行使价
  callPrice?: number     // 收回价（仅 CBBC）
  maturityDate: string   // 到期日 (YYYY-MM-DD)
  listingDate: string    // 上市日 (YYYY-MM-DD)
  outstandingQty: number // 街货量（份）
  outstandingPct: number // 街货量百分比
  turnover: number       // 成交额
  lastPrice: number      // 最新价
  entitlementRatio: number // 换股比率
}

ExpiryDistributionItem（到期分布数据点） {
  date: string               // 到期日或月份
  cbbcCount: number          // CBBC 数量
  warrantCount: number       // 窝轮数量
  totalCount: number         // 合计数量
  cbbcValue: number          // CBBC 街货总值（图表系列名：CBBC 街货总值）
  warrantValue: number       // 窝轮街货总值（图表系列名：窝轮街货总值）
  totalValue: number         // 合计总值
  // —— 新增：到期维度聚合指标（4 条折线） ——
  warrantStreetQtyShares: number   // 到期窝轮街货总量(正股数) = Σ(outstandingQty / entitlementRatio)
  warrantWeightedStrike: number    // 加权窝轮行权价 = Σ((该窝轮正股数 / 到期窝轮正股数总量) × strikePrice)
  cbbcStreetQty: number            // 到期牛熊证街货总量 = Σ(outstandingQty)
  cbbcWeightedStrike: number       // 加权牛熊证行权价 = Σ((outstandingQty / 到期CBBC街货总量) × strikePrice)
}

Summary（汇总指标） {
  activeCbbcCount: number        // 活跃 CBBC 数量
  activeWarrantCount: number     // 活跃窝轮数量
  cbbcTotalValue: number         // CBBC 街货总值（街货量 × 价格）
  warrantTotalValue: number      // 窝轮街货总值（街货量 × 价格）
  cbbcIssueTotalValue: number    // CBBC 发行量总值（发行总量 × 价格）
  warrantIssueTotalValue: number // 窝轮发行量总值（发行总量 × 价格）
  cbbcStreetValuePct: number     // CBBC 街货总值占发行量总值百分比
  warrantStreetValuePct: number  // 窝轮街货总值占发行量总值百分比
  cbbcIssueTotalQty: number      // CBBC 发行总量（份，不乘价格）
  warrantIssueTotalQty: number   // 窝轮发行总量（换算正股数：逐只 issueSize / entitlementRatio）
  cbbcStreetTotalQty: number     // CBBC 街货总量（份，牛证+熊证合并）
  warrantStreetTotalQty: number  // 窝轮街货总量（换算正股数：逐只 outstandingQty / entitlementRatio）
  cbbcStreetQtyPct: number       // CBBC 街货总量占发行总量百分比
  warrantStreetQtyPct: number    // 窝轮街货占比(量)：换算正股数的街货总量 / 换算正股数的发行总量
  dataTimestamp: string
}
```

**理由**：统一数据模型让筛选和分析逻辑可以同时处理 CBBC 和 Warrant，减少重复代码。Summary 按 CBBC（牛证+熊证合并）和窝轮（认购证+认沽证合并）两个大类统计街货总量、街货总值、发行总量、发行量总值及各项占比，与大类维度保持一致，便于投资者直观对比 CBBC 与窝轮的整体指标。

### D5: 分析计算 — 纯前端计算，后端仅做数据代理

**选择**：所有聚合、占比、分组计算在前端完成

**替代方案**：
- *后端计算返回聚合结果*：减少前端负担但降低交互灵活性
- *WebWorker 后台计算*：首期数据量（数千条）无需 Worker

**理由**：
- 筛选条件频繁变化，前端计算避免每次筛选都请求后端
- 恒指相关衍生品通常数千条，现代浏览器处理无压力
- 便于后续迁移至小程序（计算逻辑直接复用）

### D6: 项目结构 — 按功能模块分层

```
stock/
├── client/                  # React 前端
│   ├── src/
│   │   ├── components/      # UI 组件
│   │   │   ├── charts/      # ECharts 图表组件
│   │   │   │   ├── PieChart.tsx           # 占比饼图
│   │   │   │   ├── ExpiryDistribution.tsx # 到期分布曲线（含 4 条新增折线：窝轮街货(正股数)/加权行权价、CBBC 街货/加权行权价），底部 checkbox 控制各系列显示/隐藏
│   │   │   │   ├── CallPriceDistribution.tsx  # 回收价分布曲线
│   │   │   │   └── StrikePriceDistribution.tsx # 行权价分布曲线
│   │   │   ├── filters/     # 筛选器组件
│   │   │   │   ├── FilterPanel.tsx        # 筛选面板
│   │   │   │   └── UnderlyingSelector.tsx # 正股搜索输入框（替代原下拉选择器）
│   │   │   └── cards/       # 数据卡片组件
│   │   ├── hooks/           # 自定义 Hooks
│   │   ├── services/        # API 调用层
│   │   ├── utils/           # 工具函数（分析计算）
│   │   │   ├── analytics.ts # 核心分析逻辑（含分布曲线计算）
│   │   │   ├── parser.ts    # CSV 解析
│   │   │   └── filter.ts    # 筛选引擎
│   │   ├── types/           # TypeScript 类型定义
│   │   └── App.tsx
│   └── package.json
├── server/                  # Express 后端代理
│   ├── src/
│   │   ├── routes/          # API 路由
│   │   ├── services/        # HKEX 数据获取 & 缓存
│   │   └── index.ts
│   └── package.json
├── shared/                  # 前后端共享类型
│   └── types.ts
└── data/
    └── cache/               # CSV 缓存目录
```

**理由**：
- `client/` 和 `server/` 分离，各自独立 `package.json`
- `shared/` 存放共享 TypeScript 类型，确保前后端一致
- `utils/` 中的纯计算逻辑无 React 依赖，便于后续迁移小程序
- `data/cache/` 存放缓存的 CSV 文件，gitignore 排除

## 风险 / 权衡

### R1: HKEX 端点稳定性
- **风险**：HKEX 可能变更 CSV 端点 URL 或字段格式
- **缓解**：CSV 解析器使用字段名匹配而非位置索引；端点 URL 集中配置，易于修改

### R2: 数据延迟
- **风险**：HKEX 公开 CSV 为盘后数据，无法反映盘中变化
- **缓解**：在 UI 上明确标注数据时间戳；这是公开免费数据的固有限制，后续可考虑接入付费实时源

### R3: CSV 编码与格式不一致 ✅ 已验证并修复
- **风险**：CBBC 和 Warrant 的 CSV 可能有不同的列名、编码或分隔符
- **实际情况**（2026-04-04 确认）：
  - **编码**：HKEX CSV 文件实际使用 **UTF-16 LE 编码**（BOM: `FF FE`），而非 UTF-8 或 Big5。若以 UTF-8 解码会导致每个字符后附带 `\0` NULL 字节，所有字符串匹配失败
  - **分隔符**：使用 **Tab (`\t`) 分隔**，而非逗号
  - **列名简写**：CBBC 表头为 `CBBC Code | Issuer | UL | Bull/Bear | ...`，Warrant 表头为 `DW Code | Issuer | UL | Call/Put | ...`，正股列名为 `UL` 而非 `underlying`
  - **表头位置**：CSV 前 1-2 行为说明文字（如 "Updated: 02/04/2026"），真正的表头从后续行开始
- **修复措施**：
  - `decodeCSV()` 增加 BOM 检测，支持 UTF-16 LE / UTF-16 BE / UTF-8 BOM 三种编码
  - `parseCSVLines()` 增加 `detectDelimiter()` 自动检测 Tab/逗号分隔符
  - `findColumnIndex()` 改为两轮匹配（精确匹配优先 + 部分匹配兜底），短 pattern（如 `'ul'`）仅做精确匹配，避免误匹配 `'Bull'` 等
  - 表头检测增加 `'cbbc code'`、`'dw code'` 等实际列名模式

### R4: 查询卡死问题 ✅ 已修复（2026-04-04）
- **问题**：输入股票代码后点击查询按钮会卡死，原因是每次请求都从 HKEX 实时下载全量 CSV（~3.3MB），HKEX 服务器响应慢（5-30s）导致请求阻塞
- **根因**：原缓存策略按交易日判断，服务重启后内存缓存清空 + 新交易日无本地文件 → 必须等待 HKEX 下载完成
- **修复**：改为四级数据加载策略（内存缓存 30 分钟 → 本地 CSV 两日有效 → HKEX 下载 → 过期降级），CSV 下载后保存到本地两日内不重复下载，服务重启后优先从本地 CSV 加载
- **效果**：首次查询仍需等待下载（5-30s），但后续两日内所有查询从本地加载（<100ms），服务重启后也不会重新下载

### R5: 跨域与网络限制
- **风险**：用户网络环境可能无法访问 HKEX 端点（防火墙等）
- **缓解**：后端代理已解决浏览器跨域；对网络不可达情况，使用缓存数据降级展示并提示用户

### R6: 小程序迁移成本
- **风险**：React 组件无法直接用于微信小程序
- **缓解**：核心计算逻辑（`utils/`）与 UI 分离，可直接复用；图表需替换为小程序兼容方案（如 wx-charts 或 ECharts 小程序版）

### R7: 数据加载阶段页面卡死 + 无进度反馈 ✅ 已修复（2026-04-04）
- **问题**：后端日志显示 CBBC（5661 条）和 Warrant（7680 条）从本地 CSV 成功解析，但网页仍然处于卡死无响应状态。同时用户在数据加载期间只看到一个旋转动画和"正在获取数据..."文字，不知道后端实际在做什么（下载、解析还是等待）
- **根因**（两个叠加因素）：
  1. **CSV 解析是同步 CPU 密集操作**：`parseCBBCcsv()` 和 `parseWarrantCSV()` 遍历数千行字符串进行正则匹配和字段映射，虽然文件读取已改为异步，但解析本身是同步的。CBBC 和 Warrant 使用不同的并发锁，两者的 CSV 解析几乎同时执行，长时间占用事件循环导致 HTTP 响应无法发出
  2. **前端 axios 无超时配置**：后端即使处理完数据，如果 JSON 序列化和传输延迟，前端默认无限等待，没有任何中间状态反馈
- **修复**（三个方面）：
  1. **`hkexService.ts` — CSV 解析前让出事件循环**：在调用 `parseCBBCcsv()` / `parseWarrantCSV()` 前通过 `setImmediate` 让出事件循环，使积压的 I/O 回调（如 HTTP 响应发送）有机会执行，避免两个大型 CSV 解析连续阻塞事件循环
  2. **`hkexService.ts` — 添加数据加载状态追踪**：在每个加载阶段更新全局 `loadingStatus` 对象（idle → checking-cache → reading-local → parsing → downloading → done/error），新增 `/api/loading-status` API 供前端轮询查询当前后端处理进度
  3. **前端 — 分阶段加载进度提示 UI**：`useDerivativesData` hook 新增 `loadingProgress` 状态，通过每 500ms 轮询 `/api/loading-status` 获取后端实时进度。`App.tsx` 加载界面从简单旋转升级为详细进度面板，显示 CBBC/Warrant 各自的加载阶段（检查缓存/读取本地/解析/下载）、已用时间、提示信息。`api.ts` 为数据请求添加 40s 超时（比后端 35s 超时略大），为状态轮询添加 3s 超时
- **效果**：CSV 解析不再连续阻塞事件循环，数据加载期间用户能看到实时进度（"正在解析 CBBC 数据..."、"正在从 HKEX 下载窝轮数据..."等），超时后前端收到明确错误而非无限卡死

## 开放问题

- HKEX 历史月度 ZIP 的具体 CSV 字段结构需实际下载确认（可能同样使用 UTF-16 LE + Tab 分隔）
- ~~正股选择器的下拉列表数据来源~~（已解决：改为用户主动输入搜索，不再需要预加载正股列表）
- ~~HKEX CSV 编码与格式~~（已解决：确认为 UTF-16 LE 编码 + Tab 分隔 + 简写列名，`csvParser.ts` 已实现自动检测）
- 部署方案：本地运行 vs 部署到云服务？
