## 上下文

到期分布曲线已拆分为窝轮图（8 系列）和牛熊证图（8 系列）。当前柱子仅展示汇总数量，无法下钻查看具体产品。用户需要点击四种数量柱子（认购证/认沽证/牛证/熊证）各自独立弹出对应类型的产品明细列表。

**现有代码结构：**
- 子组件 Props 只有 `data: ExpiryDistributionItem[]` + `loading`，无原始产品数据
- 容器 `ExpiryDistribution.tsx` 也只接收聚合数据
- `DerivativeProduct` 类型缺少 `delta` 和 `impliedVolatility` 字段
- `csvParser.ts` 的 `parseWarrantCSV` 未提取 Delta 和 Implied Volatility 列（HKEX CSV 中存在）
- CBBC CSV 不包含 Delta / Implied Volatility

## 目标 / 非目标

**目标：**
- 四种数量柱子（认购证、认沽证、牛证、熊证）各自独立点击弹出仅含该类型的产品列表弹框
- 窝轮弹框 11 列（含 delta、引伸波幅），CBBC 弹框 10 列（含收回价）
- 模态遮罩阻止背景交互，点击 ❌ 或遮罩关闭
- `DerivativeProduct` 新增 `delta` / `impliedVolatility` 可选字段
- CSV 解析器提取窝轮 Delta 和 Implied Volatility 列

**非目标：**
- 不修改折线/实线/虚线系列的点击行为（仅柱子可点击）
- 不新增后端 API（弹框数据完全由前端从已有 products 数组过滤）
- 不修改汇总卡片或其他图表

## 决策

### D1：数据传递方式

**选择：** 将筛选后的原始产品数组 `DerivativeProduct[]` 作为新 prop `products` 从 Dashboard → ExpiryDistribution 容器 → 两个子组件逐层透传。

**理由：** 弹框需要按 `maturityDate + type` 过滤原始产品。聚合后的 `ExpiryDistributionItem` 不含单产品明细，必须有原始数据。透传是最简单直接的方式，不需要 context 或全局状态。

**替代方案：** 使用 React Context 提供产品数据 → 过度设计，仅两层传递不需要 Context。

### D2：弹框组件设计

**选择：** 创建一个通用的 `ProductDetailModal` 组件，通过 props 控制：
- `open: boolean` — 是否显示
- `onClose: () => void` — 关闭回调
- `title: string` — 弹框标题（如 "认购证 · 2026-06-28"）
- `products: DerivativeProduct[]` — 已过滤的产品列表
- `category: 'warrant' | 'cbbc'` — 决定展示窝轮列还是 CBBC 列

**理由：** 四种柱子共用同一弹框组件，通过 `category` 区分列配置，避免重复代码。

### D3：ECharts 柱子点击事件

**选择：** 使用 `chart.on('click', { seriesName: '认购证数量' }, handler)` 精确绑定到数量柱图系列的 click 事件。handler 中从 `params.name`（到期日）和 `params.seriesName`（系列名称）推导出 `maturityDate` 和 `type`，过滤 products 后打开弹框。

**理由：** ECharts 原生支持按 seriesName 过滤事件，不需要额外判断。堆叠柱图的每一段都可独立响应 click。

### D4：弹框中"街货正股数"计算

**选择：** 在弹框表格中实时计算 `outstandingQty / entitlementRatio`，不新增字段到 `DerivativeProduct`。

**理由：** 这是一个纯展示衍生值，两个源字段已存在，无需冗余存储。街货正股数比发行量等价正股数更具投资参考价值，反映当前市场实际持仓的正股等价数量。

### D5：delta / impliedVolatility 字段处理

**选择：** 在 `DerivativeProduct` 中新增 `delta?: number` 和 `impliedVolatility?: number` 可选字段。`parseWarrantCSV` 中通过 `findColumnIndex` 查找 `'delta'` 和 `'implied volatility'` / `'iv'` 列并解析。CBBC 产品这两个字段为 `undefined`。

**理由：** HKEX Warrant CSV 表头包含 `Delta (%)` 和 `Implied Volatility` 列。可选字段确保 CBBC 数据不受影响。

### D6：弹框样式与交互

**选择：** 
- 遮罩层：`fixed inset-0 z-50 bg-black/50 flex items-center justify-center`
- 弹框体：白色/深色（跟随看板主题 dark mode）圆角卡片，最大宽度 90vw、最大高度 80vh，内部表格可滚动
- 关闭：右上角 ❌ 按钮 + 点击遮罩关闭
- 使用 React Portal 渲染到 `document.body`，确保 z-index 不被父级 overflow 裁剪

**理由：** Portal 是模态弹框的标准做法，TailwindCSS 的 `fixed` + `z-50` 确保层级正确。

## 风险 / 权衡

| 风险 | 缓解 |
|------|------|
| HKEX CSV 中 Delta / IV 列名不确定 | `findColumnIndex` 支持多个候选名，匹配失败时字段为 undefined，不影响其他功能 |
| 某到期日产品数量过多导致弹框列表很长 | 弹框内 `max-height: 80vh` + `overflow-y: auto` 滚动，后续可加虚拟滚动 |
| 产品数组透传增加 props 层级 | 仅 3 层（Dashboard → 容器 → 子组件），可接受 |
| 按月聚合模式下点击柱子需要匹配月份而非精确日期 | handler 中检测 date 格式：`YYYY-MM` 匹配月份、`YYYY-MM-DD` 匹配精确日期 |
