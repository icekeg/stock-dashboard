# 任务清单

## 变更: add-chart-minimize-toggle

---

## 1. 通用组件

- [x] 1.1 创建 `CollapsibleChart` 组件（`client/src/components/charts/CollapsibleChart.tsx`）
  - Props: `title: string`, `children: ReactNode`, `defaultCollapsed?: boolean`
  - 内部 `useState` 管理 collapsed 状态
  - collapsed=false: 渲染标题行 + children
  - collapsed=true: 仅渲染标题行（高度 h-10，一条横线），children 不渲染
  - 标题行：左侧标题文字，右侧切换按钮（▼/▲ 或类似图标）
  - 按钮 hover 有视觉反馈

## 2. 集成到 6 张图表

- [x] 2.1 `ExpiryDistribution.tsx` 容器中，用 `CollapsibleChart` 分别包装窝轮子图和 CBBC 子图
- [x] 2.2 `ListingDistribution.tsx` 容器中，用 `CollapsibleChart` 分别包装窝轮子图和 CBBC 子图
- [x] 2.3 `CallPriceDistribution.tsx` 外层用 `CollapsibleChart` 包装（标题"回收价分布(CBBC)"）
- [x] 2.4 `StrikePriceDistribution.tsx` 外层用 `CollapsibleChart` 包装（标题"行权价分布"）

## 3. 回归验证

- [x] 3.1 6 张图表各自有最小化按钮
- [x] 3.2 点击最小化后图表收缩为一条横线
- [x] 3.3 最小化后按钮仍可点击
- [x] 3.4 再次点击恢复图表原样
- [x] 3.5 各图表折叠状态互不影响
- [x] 3.6 折叠后展开数据和 checkbox 状态保持不变
