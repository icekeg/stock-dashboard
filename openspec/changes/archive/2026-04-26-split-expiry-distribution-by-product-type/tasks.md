## 1. 共享常量抽离

- [x] 1.1 创建 `client/src/components/charts/expiryDistribution.shared.ts`，抽出两图共用的颜色常量、系列图标类型映射（bar / line / dashed / dashDot）、tooltip 数值格式化 helper
- [x] 1.2 定义联动所需的稳定 group id（常量或工厂函数），供容器组件统一传递给两个子组件

## 2. 窝轮图子组件

- [x] 2.1 创建 `client/src/components/charts/ExpiryDistributionWarrant.tsx`，承载 8 个窝轮系列（认购/认沽堆叠柱、购/沽轮街货总值点划线、购/沽街货实线、购/沽加权行权价虚线）
- [x] 2.2 配置窝轮图独立的 4 条 Y 轴：数量、街货总值、街货量(正股数)、加权行权价，`name` 字段按规范标注量纲
- [x] 2.3 实现窝轮图下方 8 项 checkbox 面板，图标类型与线型一致（点划线系列使用 dashDot 图标），默认全选，自管 `visible` 状态
- [x] 2.4 处理空数据状态：所有窝轮系列数值均为 0 时展示"暂无窝轮到期数据"，不渲染空 ECharts 实例
- [x] 2.5 暴露 `onChartReady` 回调并在其中调用 `chart.group = groupId`，为跨图联动做准备

## 3. 牛熊证图子组件

- [x] 3.1 创建 `client/src/components/charts/ExpiryDistributionCBBC.tsx`，承载 4 个 CBBC 系列（CBBC 柱、街货总值点划线、街货总量实线、加权行权价虚线）
- [x] 3.2 配置 CBBC 图独立的 4 条 Y 轴，街货量轴 `name` 标注为"街货总量(份)"
- [x] 3.3 实现 CBBC 图下方 4 项 checkbox 面板，与窝轮图风格一致但状态独立
- [x] 3.4 处理空数据状态：所有 CBBC 系列数值均为 0 时展示"暂无牛熊证到期数据"
- [x] 3.5 暴露 `onChartReady` 回调赋值 `chart.group`

## 4. 容器组件重构

- [x] 4.1 改造 `client/src/components/charts/ExpiryDistribution.tsx` 为容器：接收 `data`、按月切换等原有 props，不再自身渲染 ECharts
- [x] 4.2 容器内使用 flex 纵向布局，窝轮图占比约 55%、CBBC 图约 40%，中间留间隙
- [x] 4.3 容器通过 `useEffect` 调用 `echarts.connect(groupId)` 实现两图联动，卸载时调用 `echarts.disconnect(groupId)`，处理 React StrictMode 双挂载幂等性
- [x] 4.4 保留原有按月聚合开关/loading 等容器级 UI，传递给两个子组件

## 5. 汇总卡片顺序调整

- [x] 5.1 定位看板顶部汇总卡片的渲染位置（Dashboard 主页面或其容器组件），确认是 JSX 直写还是数组 map 渲染
- [x] 5.2 顶部行 5 张基础卡片顺序调整为：活跃窝轮 → 活跃 CBBC → 窝轮街货总值 → CBBC 街货总值 → 数据更新时间
- [x] 5.3 第一行 4 列调整为：窝轮街货总量(正股数) | 窝轮街货总值 | CBBC 发行总量 | CBBC 发行量总值
- [x] 5.4 第二行 4 列调整为：窝轮发行总量(正股数) | 窝轮发行量总值 | CBBC 街货总量 | CBBC 街货总值
- [x] 5.5 第三行 4 列占比调整为：窝轮街货占比(量) | 窝轮街货占比(值) | CBBC 街货占比(量) | CBBC 街货占比(值)
- [x] 5.6 确认 skeleton 加载状态、响应式布局、tailwind class 仍正确匹配新顺序

## 6. 回归验证

- [x] 6.1 两图独立渲染正确，系列完整且颜色/线型与规范一致
- [x] 6.2 鼠标悬停在任一图时，另一图同到期日位置出现联动十字线
- [x] 6.3 每图 tooltip 仅展示本图系列，禁止混入另一类产品
- [x] 6.4 两图 checkbox 各自独立切换，互不影响
- [x] 6.5 按月聚合切换两图同步工作
- [x] 6.6 空数据场景（窝轮无数据 / CBBC 无数据 / 两者都无数据）均正确展示
- [x] 6.7 汇总卡片自左至右阅读顺序为"窝轮 → CBBC"，与拆分后图表上下顺序一致
- [x] 6.8 1280px 最小宽度下两图与汇总卡片均完整可见，无水平滚动
