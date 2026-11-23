## 上下文

当前到期分布曲线图展示 11 条数据系列，其中"窝轮街货总值"（`warrantValue`）将认购证和认沽证的 Σ(outstandingQty × lastPrice) 合并为单一折线。上一个变更（split-warrant-strike-by-type）已成功将窝轮街货(正股数)和加权行权价按购轮/沽轮拆分为独立曲线，本次变更对街货总值维度做同样处理。

涉及的代码文件：
- **类型定义**：`shared/types.ts` — `ExpiryDistributionItem` 接口（行 118-148），包含 `warrantValue` 字段
- **计算函数**：`client/src/utils/analytics.ts` — `calcExpiryDistribution()` 函数（行 68-161），在窝轮分支（行 124-125）合并累加 `item.warrantValue += value`
- **图表组件**：`client/src/components/charts/ExpiryDistribution.tsx` — `SERIES_META`（行 24）和 `series` 配置（行 251-261）中包含"窝轮街货总值"系列

## 目标 / 非目标

**目标：**
- 将 `ExpiryDistributionItem.warrantValue` 拆分为 `callWarrantValue`（购轮街货总值）和 `putWarrantValue`（沽轮街货总值）
- 移除合并的 `warrantValue` 字段（BREAKING）
- 在到期分布折线图中用两条独立曲线替代原有的单一"窝轮街货总值"曲线
- 更新 tooltip、checkbox 面板、系列总数（从 11 个变为 12 个）

**非目标：**
- 不修改汇总卡片中的"窝轮街货总值"合计数（`summary.warrantTotalValue`），那是全局汇总维度，与到期分布维度无关
- 不拆分 CBBC 街货总值（`cbbcValue` 保持不变）

## 决策

### 1. 类型定义变更（shared/types.ts）

在 `ExpiryDistributionItem` 接口中：
- **移除** `warrantValue: number` 字段
- **新增** `callWarrantValue: number`（购轮街货总值 = 认购证的 Σ(outstandingQty × lastPrice)）
- **新增** `putWarrantValue: number`（沽轮街货总值 = 认沽证的 Σ(outstandingQty × lastPrice)）

`totalValue` 保持不变（= cbbcValue + callWarrantValue + putWarrantValue）。

**理由**：与此前拆分 `callStreetQtyShares`/`putStreetQtyShares` 的模式一致。不保留 `warrantValue` 合并字段（不像上次保留了 `warrantStreetQtyShares` 作为向后兼容），因为 proposal 明确要求移除合并曲线。

### 2. 计算逻辑变更（analytics.ts — calcExpiryDistribution）

在窝轮分支的 `else` 块中，原本执行 `item.warrantValue += value`，改为：
```
if (p.type === 'call') {
  item.callWarrantValue += value;
} else {
  item.putWarrantValue += value;
}
```
这与同一块中已有的 `callStreetQtyShares`/`putStreetQtyShares` 拆分模式完全一致。

### 3. 图表组件变更（ExpiryDistribution.tsx）

- `SERIES_META`：移除 `{ key: 'warrantValue', name: '窝轮街货总值' }`，新增两条：
  - `{ key: 'callWarrantValue', name: '购轮街货总值', color: '#fb923c', icon: 'line' }`（橙色，与购轮系列色系一致）
  - `{ key: 'putWarrantValue', name: '沽轮街货总值', color: '#a78bfa', icon: 'line' }`（紫色，与沽轮系列色系一致）
- `series`：移除原"窝轮街货总值"系列配置，新增两条折线系列，均绑定 yAxis[1]
- 系列总数从 11 变为 12
- 注释中 `所有 11 个系列` → `所有 12 个系列`

**颜色选择理由**：购轮用橙色系（#fb923c 与购轮街货(正股数)相近），沽轮用紫色系（#a78bfa 与沽轮街货(正股数)相近），保持视觉一致性。

## 风险 / 权衡

- **BREAKING 变更**：移除 `warrantValue` 字段会破坏任何直接引用此字段的代码。但本项目前端和后端为同一仓库，不存在外部消费者，因此风险可控。
- **系列数量增加**：从 11 个增至 12 个，checkbox 面板可能略显拥挤。但增加 1 个系列的影响很小，当前布局已使用 `flex-wrap`，可自动换行。
