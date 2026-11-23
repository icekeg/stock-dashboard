## 上下文

当前到期分布图中，"窝轮加权行权价"以单条琥珀色虚线（#f59e0b）展示，将所有认购证与认沽证合并计算加权平均行权价。投资者无法区分同一到期日下认购证和认沽证各自的加权行权价差异。

涉及的代码层级为三层：
1. **类型层** (`shared/types.ts`) — `ExpiryDistributionItem` 接口定义到期分布数据结构
2. **分析层** (`client/src/utils/analytics.ts`) — `calcExpiryDistribution` 函数按到期日分组累加，二次遍历计算加权行权价
3. **图表层** (`client/src/components/charts/ExpiryDistribution.tsx`) — ECharts 配置与 checkbox 控制，当前 `warrantWeightedStrike` 映射到 yAxis[3]（价格轴）

## 目标 / 非目标

**目标：**
- 将"窝轮加权行权价"单条虚线替换为"购轮加权行权价"和"沽轮加权行权价"两条独立虚线
- 购轮加权行权价 = Σ(认购证正股数 × strikePrice) / Σ(认购证正股数)
- 沽轮加权行权价 = Σ(认沽证正股数 × strikePrice) / Σ(认沽证正股数)
- 底部 checkbox 控制面板相应拆分
- tooltip 显示拆分后的购轮/沽轮加权行权价

**非目标：**
- 不修改 CBBC 相关的柱图、曲线或 CBBC 加权行权价
- 不修改后端 API、数据获取逻辑、筛选逻辑
- 不修改窝轮数量柱图、街货(正股数)曲线等其他已拆分的系列
- 不修改汇总指标卡片

## 决策

### 决策 1：在 `ExpiryDistributionItem` 中新增 2 个字段

新增 `callWarrantWeightedStrike`、`putWarrantWeightedStrike` 两个字段，保留原有的 `warrantWeightedStrike` 作为合并计算值（向后兼容）。

**替代方案：** 直接替换 `warrantWeightedStrike` 为两个拆分字段并移除原字段。**否决理由：** 会破坏其他可能引用 `warrantWeightedStrike` 的代码，且合并值在其他场景仍可能有参考价值。

### 决策 2：在 `calcExpiryDistribution` 中按 type 细分累加 strikeSum

在现有 Accumulator 中新增 `_callStrikeSum` 和 `_putStrikeSum` 两个临时字段，在 `category === 'warrant'` 分支内的 `p.type === 'call'` / `'put'` 子分支中分别累加 `shares * strikePrice`。二次遍历时分别计算：
- `callWarrantWeightedStrike = _callStrikeSum / callStreetQtyShares`（callStreetQtyShares > 0 时）
- `putWarrantWeightedStrike = _putStrikeSum / putStreetQtyShares`（putStreetQtyShares > 0 时）

无需修改函数签名或调用方式。

### 决策 3：图表系列变更方案

- **窝轮加权行权价**：将原来 1 条虚线替换为 2 条："购轮加权行权价"（橙色系 #f59e0b）和"沽轮加权行权价"（紫色系 #c084fc），均使用虚线样式，映射到 yAxis[3]（价格轴）
- **checkbox 控制面板**：原来 10 个系列变为 11 个，新增的 2 个替代原来的 1 个（净增 1 个控制项）

### 决策 4：颜色方案

| 系列 | 颜色 | 说明 |
|------|------|------|
| 购轮加权行权价（虚线） | #f59e0b (琥珀色) | 沿用原窝轮加权行权价暖色系 |
| 沽轮加权行权价（虚线） | #c084fc (浅紫) | 对应认沽证冷色系 |

## 风险 / 权衡

- **系列数增加**：从 10 个增至 11 个，checkbox 面板略显拥挤。缓解：使用 `flex-wrap` 自动换行，已有此样式。
- **向后兼容**：保留 `warrantWeightedStrike` 合并计算字段，确保其他引用处无需修改。
- **性能**：新增两个临时累加字段和二次遍历中的两次除法，对数千条数据的遍历无可测量的性能影响。
- **某一方向无窝轮时**：若某到期日只有认购证无认沽证（或反之），对应的加权行权价为 0，图表上该点不显示或显示为 0。
