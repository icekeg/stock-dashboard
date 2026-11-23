## 技术决策

### D1: 通用可折叠容器组件 `CollapsibleChart`

**决策**：创建一个通用包装组件 `CollapsibleChart`，接受 `title`、`children`、`defaultCollapsed` props。内部管理 collapsed 状态，collapsed=true 时只渲染标题行 + 展开按钮（高度约 40px 一条横线），collapsed=false 时渲染完整 children。

**理由**：6 张图表结构各异，用包装组件最干净，无需修改每个图表内部代码。

### D2: 按钮位置与样式

**决策**：最小化/展开按钮放在图表标题栏右侧（或图表容器右上角），使用箭头图标（▼ 展开 / ▲ 收起，或 ─ 最小化 / □ 还原）。按钮尺寸足够大（至少 24x24），hover 时有视觉反馈。

**理由**：标题栏右侧是最常见的折叠按钮位置，用户直觉可发现。

### D3: 最小化后的视觉表现

**决策**：collapsed 状态下，容器仅显示一个窄条（h-10，约 40px），包含图表标题（左侧）和展开按钮（右侧），背景保持与正常状态一致（bg-slate-800），底部有 1px border 作为视觉分隔线。

**理由**：用户需求明确"收缩成一条横线"，保留标题让用户知道是哪张图表。

### D4: 状态管理方式

**决策**：每个 `CollapsibleChart` 实例内部使用 `useState` 管理自身 collapsed 状态，不提升到 App 层。

**理由**：折叠状态是纯 UI 展示偏好，无数据依赖，不需要全局状态。图表数据在 collapsed 时仍保持加载（只是不渲染 DOM），展开时无需重新获取。

### D5: 应用位置

**决策**：在 App.tsx 中用 `CollapsibleChart` 包装以下 6 个图表（保留现有 props 不变）：
1. `ExpiryDistribution`（内含窝轮到期 + CBBC 到期两张子图，作为一个整体折叠）
2. `ListingDistribution`（内含窝轮发行 + CBBC 发行两张子图，作为一个整体折叠）
3. `CallPriceDistribution`（回收价分布）
4. `StrikePriceDistribution`（行权价分布）

**注意**：ExpiryDistribution 和 ListingDistribution 各自内含 2 张子图（窝轮+CBBC），按用户需求"窝轮到期曲线表"和"牛熊证到期分布曲线表"应该分开独立折叠。因此需要在子图级别应用 CollapsibleChart，而不是容器级别。

**修正决策**：在以下 6 个子图/组件级别应用折叠：
1. `ExpiryDistributionWarrant`（窝轮到期曲线）
2. `ExpiryDistributionCBBC`（牛熊证到期分布曲线）
3. `ListingDistributionWarrant`（窝轮发行统计）
4. `ListingDistributionCBBC`（牛熊证发行统计）
5. `CallPriceDistribution`（回收价分布）
6. `StrikePriceDistribution`（行权价分布）

实现方式：在各自的容器组件（ExpiryDistribution.tsx、ListingDistribution.tsx）和独立组件中使用 CollapsibleChart 包装。
