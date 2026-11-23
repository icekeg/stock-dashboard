## 1. 项目初始化与基础架构

- [x] 1.1 创建 monorepo 目录结构（client/、server/、shared/、data/cache/），初始化根目录 package.json 及工作区配置
- [x] 1.2 初始化 server/ — Express + TypeScript 项目，配置 tsconfig、开发脚本（ts-node-dev 热重载）、CORS 中间件
- [x] 1.3 初始化 client/ — Vite + React 18 + TypeScript 项目，安装 ECharts、TailwindCSS 并完成配置
- [x] 1.4 创建 shared/types.ts — 定义 DerivativeProduct 统一接口及相关枚举（ProductType、ProductCategory）、API 响应类型（含 stale 标记）

## 2. 后端数据获取与缓存（hkex-data-fetcher）

- [x] 2.1 实现 CSV 解析器 — CBBC 和 Warrant 各自的字段映射函数，支持 **UTF-16 LE（BOM 检测）/ UTF-8 / Big5** 编码自动检测，**Tab/逗号分隔符自动检测**，列名两轮匹配（精确优先 + 短 pattern 如 `UL` 仅精确匹配避免误匹配 `Bull`），表头行自动定位（跳过 HKEX 说明行），异常行跳过并记录警告日志
- [x] 2.2 实现文件缓存服务 — ~~按交易日写入/读取 data/cache/ 目录~~ **改为两日（48小时）有效期**，基于文件修改时间判断有效性，自动清理过期文件（保留最近 3 个），支持降级读取过期缓存
- [x] 2.3 实现 HKEX 代理服务 — ~~请求 cbbcFullList.csv 和 dwFullList.csv~~ **改为四级数据加载策略**：① 内存缓存（30 分钟有效）→ ② 本地 CSV 文件（两日内有效）→ ③ HKEX 下载并保存到本地 → ④ 过期本地 CSV 降级（附 stale 标记），解决查询卡死问题
- [x] 2.4 实现 API 路由 — `/api/cbbc/list`、`/api/warrant/list`（**underlying 参数改为必填**，不传返回 400）、`/api/cbbc/history/:month`（历史月度 ZIP 下载解压缓存）、`/api/underlyings`（返回所有可用正股列表及产品数量）
- [x] 2.5 缓存服务异步化 — `cacheService.ts` 所有文件操作从同步（`fs.readFileSync`/`statSync`/`writeFileSync`/`readdirSync`）改为异步（`fs/promises` 的 `readFile`/`stat`/`writeFile`/`readdir`），避免读写 3-6MB CSV 文件时阻塞 Node.js 事件循环
- [x] 2.6 并发锁（Promise 复用） — `hkexService.ts` 为 CBBC 和 Warrant 数据加载添加并发锁，多个并发请求到达时第一个请求开始加载，后续请求复用同一个 Promise，避免重复下载和 CSV 解析
- [x] 2.7 路由级超时保护 — `cbbc.ts` / `warrant.ts` 的 list 路由添加 35s 超时控制（略大于 HKEX 请求的 30s timeout），超时后主动返回 HTTP 504 而非让前端无限等待
- [x] 2.8 事件循环让出 — `hkexService.ts` 在调用 `parseCBBCcsv()` / `parseWarrantCSV()` 前通过 `setImmediate()` 让出事件循环，避免两个大型 CSV 同步解析连续阻塞事件循环导致 HTTP 响应无法发出
- [x] 2.9 数据加载状态追踪 API — `hkexService.ts` 维护全局 `loadingStatus` 对象，在每个阶段（idle → checking-cache → reading-local → parsing → downloading → done/error）更新状态和详情文本，`index.ts` 新增 `/api/loading-status` 端点供前端轮询
- [x] 2.10 路由响应时间日志 — `cbbc.ts` / `warrant.ts` 的 list 路由添加性能日志，记录数据加载耗时、总耗时和返回记录数

## 3. 前端筛选引擎（derivatives-filter）

- [x] 3.1 实现筛选逻辑函数（client/src/utils/filter.ts）— 按行使价区间、收回价区间、到期日区间、产品类型、产品大类进行 AND 组合筛选，默认显示所有未到期产品
- [x] 3.2 实现筛选状态管理 Hook（useFilters）— 管理所有筛选条件状态，提供重置功能，将筛选条件序列化到 URL query string 并支持从 URL 恢复

## 4. 前端分析计算（market-analytics）

- [x] 4.1 实现核心分析函数（client/src/utils/analytics.ts）— 街货量加权总值占比（**分母为全量未回收产品**，非仅筛选结果），按四种类型细分计算
- [x] 4.2 实现到期分布统计函数 — 按到期日分组的数量和街货总值统计（支持按日/按月聚合），输出按日期升序的分布数组
- [x] 4.3 **实现回收价分布统计函数** — 筛选后 CBBC 产品按回收价（callPrice）自适应区间分组的数量分布，牛证/熊证分类统计
- [x] 4.4 **实现行权价分布统计函数** — 筛选后所有产品按行权价（strikePrice）自适应区间分组的数量分布，四种类型分类统计
- [x] 4.5 **实现按大类街货总量统计** — 在 `calcSummary` 中按 CBBC（牛证+熊证合并）和窝轮（认购证+认沽证合并）两个大类累加 `outstandingQty`（纯份数，不乘价格），使用已有的 `cbbcStreetTotalQty`/`warrantStreetTotalQty` 字段

## 5. 前端 API 服务层与数据 Hook

- [x] 5.1 实现 API 调用层（client/src/services/api.ts）— 封装 CBBC 和 Warrant 列表请求（**underlying 参数改为必填**），~~正股列表请求~~（已移除未使用的 `fetchUnderlyings` 函数），处理错误和 stale 状态
- [x] 5.2 实现数据管理 Hook（useDerivativesData）— 并行获取 CBBC 和窝轮数据、合并、应用筛选、计算分析指标（含全量数据用于占比分母），管理 loading/error/stale 状态，**新增 underlyingNotFound 标记，当正股不存在时给出明确提示**
- [x] 5.3 **实现正股选择 Hook（useUnderlying）** — 管理当前选中正股状态、URL 持久化，~~启动时获取正股列表~~（已移除），**改为由用户主动输入正股编号后触发查询**
- [x] 5.4 前端请求超时配置 — `api.ts` 为数据请求设置 40s 超时（略大于后端 35s 路由超时），状态轮询请求 3s 超时，历史数据请求 60s 超时
- [x] 5.5 加载状态轮询 API — `api.ts` 新增 `fetchLoadingStatus()` 函数和 `LoadingStatus` 接口，调用 `/api/loading-status` 获取后端加载进度
- [x] 5.6 数据加载进度管理 — `useDerivativesData` 新增 `LoadingProgress` 接口和 `loadingProgress` 状态，每 500ms 轮询后端状态，映射为用户可读的阶段消息（等待/读取缓存/解析/下载/传输/完成），支持已耗时计时

## 6. 看板 UI 组件（dashboard-ui）

- [x] 6.1 实现看板整体布局（App.tsx）— 顶部标题栏（含正股选择器）+ 汇总卡片行 + 筛选面板 + 图表区域（5 个图表），适配 1280px+ 桌面宽度
- [x] 6.2 **实现正股选择器组件** — 下拉选择器，列出所有可用正股及产品数量，切换时重新加载数据并重置筛选
- [x] 6.3 实现汇总指标卡片组件 — 四行布局：顶部行 5 张基础指标（活跃数+街货总值+更新时间）；第一行 4 列（CBBC 发行总量、CBBC 发行量总值、窝轮街货总量、窝轮街货总值）；第二行 4 列（CBBC 街货总量、CBBC 街货总值、窝轮发行总量、窝轮发行量总值）；第三行 4 列街货占比（量和值维度，CBBC/窝轮对齐），加载中显示 skeleton
- [x] 6.4 实现筛选面板组件 — 产品大类选择、类型多选、行使价/收回价区间输入（收回价仅 CBBC 时显示）、到期日区间、快捷时间按钮（1/3/6个月/全部）、重置按钮
- [x] 6.5 实现产品数量占比饼图组件 — ECharts 饼图，四种类型不同颜色，标注名称/数量/百分比，tooltip 显示详情，空数据展示提示
- [x] 6.6 实现街货量加权占比饼图组件 — ECharts 饼图，展示筛选后各类型街货量占全量的比例，并排展示便于对比
- [x] 6.7 实现到期分布折线图组件 — ECharts 折线/面积图，X 轴到期日、Y 轴数量/总值，CBBC 和窝轮分系列，支持数量/总值视图切换和按月聚合切换，**新增 4 条折线叠加展示：到期窝轮街货总量(正股数)、加权窝轮行权价、到期牛熊证街货总量、加权牛熊证行权价**
- [x] 6.8 **实现回收价分布曲线图组件** — ECharts 柱状图，X 轴回收价区间、Y 轴产品数量，牛证/熊证不同颜色，仅窝轮时显示提示
- [x] 6.9 **实现行权价分布曲线图组件** — ECharts 堆叠柱状图，X 轴行权价区间、Y 轴产品数量，四种类型不同颜色（看涨暖色/看跌冷色）
- [x] 6.10 实现加载状态与错误处理 — 全局 loading 骨架屏、API 错误提示与重试按钮、缓存数据黄色警告条
- [x] 6.11 实现图表联动更新 — 筛选条件变更时所有 5 个图表和指标卡片联动更新，ECharts 动画过渡，2000+ 数据量下更新耗时 < 500ms
- [x] 6.12 实现数据加载进度面板 — `App.tsx` 替换简单 loading 指示器为详细进度面板，展示旋转动画、主消息、CBBC/Warrant 各自加载状态行（含彩色 StatusDot 指示器：绿色=完成、黄色=下载中、蓝色=解析中、红色=错误、灰色=等待）、已耗时计时器

## 7. 夜间模式（Dark Mode）全局配色改造

- [x] 7.1 全局样式改造 — `index.css` body 背景从 `#f8fafc` 改为 `#0f172a`（Slate 900），默认文字色 `#e2e8f0`（Slate 200）
- [x] 7.2 App.tsx 布局暗色化 — 根容器 `bg-slate-900`，Header `bg-slate-800 + border-slate-700`，引导提示/错误提示/加载面板/footer 全部改为暗色系
- [x] 7.3 SummaryCards.tsx 暗色化 — 卡片背景 `bg-slate-800 + border-slate-700`，骨架屏 `bg-slate-700`，标签文字 `text-slate-400`，子注释 `text-slate-500`
- [x] 7.4 FilterPanel.tsx 暗色化 — 面板 `bg-slate-800 + border-slate-700`，标签 `text-slate-400`，输入框 `bg-slate-700 + border-slate-600`，未选中按钮 `bg-slate-700 + text-slate-300`，日期选择器暗色
- [x] 7.5 UnderlyingSelector.tsx 暗色化 — 统一为 Slate 色系（`bg-slate-700 + border-slate-600`）
- [x] 7.6 ECharts 图表暗色化 — 所有 4 个图表组件（ExpiryDistribution/CallPriceDistribution/StrikePriceDistribution/PieChart）：容器 `bg-slate-800 + border-slate-700`，标题色 `#e2e8f0`，坐标轴标签/图例 `#94a3b8`，分割线 `#334155`，坐标轴线 `#475569`，tooltip 暗色背景 `rgba(30,41,59,0.95)`，loading 遮罩 `rgba(15,23,42,0.8)`，饼图边框 `#1e293b`，空数据提示 `text-slate-500`

## 8. 窝轮发行/街货总量按行权比例换算正股数

- [x] 8.1 修改 `analytics.ts` `calcSummary` — 窝轮发行总量计算改为 `Σ(issueSize / entitlementRatio)`，窝轮街货总量改为 `Σ(outstandingQty / entitlementRatio)`，逐只除以行权比例换算成正股数（entitlementRatio ≤ 0 时视为 1）
- [x] 8.2 更新 `types.ts` 注释 — `warrantIssueTotalQty`、`warrantStreetTotalQty`、`warrantStreetQtyPct` 注释更新为"换算正股数"
- [x] 8.3 更新 `SummaryCards.tsx` 卡片标签 — "窝轮发行总量" → "窝轮发行总量(正股数)"，sub 说明"逐只 ÷ 行权比例"；"窝轮街货总量" → "窝轮街货总量(正股数)"；"窝轮街货占比(量)" sub 改为"正股数街货 / 正股数发行"
- [x] 8.4 更新 `design.md` Summary 数据结构注释

## 9. 到期分布曲线新增 4 条折线指标

- [x] 9.1 扩展 `types.ts` `ExpiryDistributionItem` — 新增 `warrantStreetQtyShares`（到期窝轮街货总量·正股数）、`warrantWeightedStrike`（加权窝轮行权价）、`cbbcStreetQty`（到期牛熊证街货总量）、`cbbcWeightedStrike`（加权牛熊证行权价）4 个字段
- [x] 9.2 修改 `analytics.ts` `calcExpiryDistribution` — 在按到期日分组时同步计算 4 个新指标：窝轮街货逐只 `outstandingQty / entitlementRatio` 累加、CBBC 街货 `outstandingQty` 累加；分组完成后二次遍历计算加权行权价（各产品份额占比 × `strikePrice`）
- [x] 9.3 修改 `ExpiryDistribution.tsx` — 新增 4 条折线系列：到期窝轮街货总量(正股数)、加权窝轮行权价、到期牛熊证街货总量、加权牛熊证行权价；新增 Y 轴（量/价格轴）；更新 tooltip 展示新指标；更新图例
- [x] 9.4 更新 openspec 文档 — `proposal.md`/`design.md`/`specs/market-analytics/spec.md`/`specs/dashboard-ui/spec.md` 更新到期分布相关描述

## 10. 到期分布图 Checkbox 系列显示/隐藏控制

- [x] 10.1 修改 `ExpiryDistribution.tsx` — 移除 ECharts 内置 legend，新增 `visibility` state 管理 8 个系列的勾选状态（默认全选）；添加 `toggleSeries` 回调；series data 根据 visibility 切换真实数据/null 数组；useEffect 依赖加入 visibility
- [x] 10.2 新增自定义 checkbox 控制面板 — 图表下方渲染 8 个 checkbox label，每个包含：自定义样式 checkbox（系列颜色边框/填充+勾选图标）、系列图标指示（柱形色块/实线/虚线）、系列名称文字（勾选时亮色/未勾选时暗色）
- [x] 10.3 更新 openspec 文档 — `design.md`（ExpiryDistribution.tsx 描述增加 checkbox 控制）、`proposal.md`（到期分布曲线和 dashboard-ui capability 增加 checkbox 描述）、`specs/dashboard-ui/spec.md`（到期分布折线图需求增加 checkbox 控制场景定义）

## 11. 到期分布图系列名称修正（总值→街货总值）

- [x] 11.1 修改 `ExpiryDistribution.tsx` — `SERIES_META` 和 `series` 中的 `CBBC 总值` → `CBBC 街货总值`、`窝轮总值` → `窝轮街货总值`；yAxis[1] name 从 `总值` → `街货总值`；tooltip formatter 匹配条件从 `总值` → `街货总值`；更新注释
- [x] 11.2 更新 openspec 文档 — `specs/dashboard-ui/spec.md`（checkbox 场景和 tooltip 场景中系列名称更新）、`design.md`（ExpiryDistributionItem 字段注释补充图表系列名）、`tasks.md`
