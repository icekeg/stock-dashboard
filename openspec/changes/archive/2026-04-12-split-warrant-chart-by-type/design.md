## 上下文

当前到期分布图中，窝轮数量以单色柱图展示（橙色），窝轮街货(正股数)以单条曲线展示（青色 #14b8a6），均为认购证与认沽证合并统计。投资者无法区分同一到期日下认购证和认沽证的数量及街货量差异。

涉及的代码层级为三层：
1. **类型层** (`shared/types.ts`) — `ExpiryDistributionItem` 接口定义到期分布数据结构
2. **分析层** (`client/src/utils/analytics.ts`) — `calcExpiryDistribution` 函数按到期日分组累加
3. **图表层** (`client/src/components/charts/ExpiryDistribution.tsx`) — ECharts 配置与 checkbox 控制

## 目标 / 非目标

**目标：**
- 将窝轮数量柱图拆分为认购证/认沽证堆叠柱图（认购橙色在下，认沽紫色在上）
- 将"窝轮街货(正股数)"单条曲线替换为"购轮街货(正股数)"和"沽轮街货(正股数)"两条独立曲线
- 底部 checkbox 控制面板相应拆分
- tooltip 显示拆分后的各项数据

**非目标：**
- 不修改 CBBC 相关的柱图、曲线或任何其他系列
- 不修改后端 API、数据获取逻辑、筛选逻辑
- 不修改加权窝轮行权价曲线（保持合并计算）
- 不修改汇总指标卡片

## 决策

### 决策 1：在 `ExpiryDistributionItem` 中新增 4 个字段

新增 `callWarrantCount`、`putWarrantCount`、`callStreetQtyShares`、`putStreetQtyShares` 四个字段，保留原有的 `warrantCount` 和 `warrantStreetQtyShares` 作为合计值（向后兼容）。

**替代方案：** 直接替换 `warrantCount` 为 `callWarrantCount + putWarrantCount`。**否决理由：** 会破坏其他可能引用 `warrantCount` 的代码（如汇总指标、tooltip 等），且合计值在其他场景仍有用。

### 决策 2：在 `calcExpiryDistribution` 中按 type 细分累加

在现有 `category === 'warrant'` 分支内，进一步判断 `p.type === 'call'` 或 `p.type === 'put'`，分别累加到新字段。无需修改函数签名或调用方式。

### 决策 3：图表系列变更方案

- **窝轮数量柱图**：将原来 1 个 `warrantCount` 系列替换为 2 个堆叠系列 `callWarrantCount`（橙色 #f97316）在下 + `putWarrantCount`（紫色 #8b5cf6）在上，共用 `stack: 'count'`
- **窝轮街货(正股数)曲线**：将原来 1 条曲线替换为 2 条："购轮街货(正股数)"（橙色系 #fb923c）和"沽轮街货(正股数)"（紫色系 #a78bfa），使用不同颜色以便与同系列的数量柱区分
- **checkbox 控制面板**：原来 8 个系列变为 10 个，新增的 4 个替代原来的 2 个（净增 2 个控制项）

### 决策 4：颜色方案

| 系列 | 颜色 | 说明 |
|------|------|------|
| 认购证数量（柱） | #f97316 (橙色) | 沿用窝轮暖色系 |
| 认沽证数量（柱） | #8b5cf6 (紫色) | 沿用窝轮冷色系 |
| 购轮街货(正股数)（线） | #fb923c (浅橙) | 与柱图同色系但有区分 |
| 沽轮街货(正股数)（线） | #a78bfa (浅紫) | 与柱图同色系但有区分 |

## 风险 / 权衡

- **系列数增加**：从 8 个增至 10 个，checkbox 面板略显拥挤。缓解：使用 `flex-wrap` 自动换行，已有此样式。
- **向后兼容**：保留 `warrantCount` 和 `warrantStreetQtyShares` 合计字段，确保其他引用处无需修改。
- **性能**：新增判断仅为一个 `if-else`，对数千条数据的遍历无可测量的性能影响。
