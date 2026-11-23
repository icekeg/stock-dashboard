## 为什么

当前"到期分布曲线"把窝轮（认购/认沽）和牛熊证（CBBC）12 个系列叠在单一 grid 上，共用 Y 轴："街货总值"轴因 CBBC 数值远大于购/沽轮，会把购/沽轮曲线挤扁贴底；"街货量"轴更是把窝轮的"正股数"和 CBBC 的"份数"两种不同量纲硬塞进同一条轴，语义存疑。投资者比较两类产品的到期分布时，视觉信息被严重压制。

看板顶部的两张汇总卡片目前是"CBBC 在左 / 窝轮在右"，而本次拆图后的阅读顺序是"窝轮在上 / CBBC 在下"，两者不一致会造成扫视体验割裂。

## 变更内容

- 把"到期分布曲线"拆分为**两个独立图表**：
  - 上方"到期分布曲线 · 窝轮"：保留窝轮相关的 8 个系列（认购柱 / 认沽柱 / 购轮值 / 沽轮值 / 购街货 / 沽街货 / 购加权行权价 / 沽加权行权价）
  - 下方"到期分布曲线 · 牛熊证"：保留 CBBC 相关的 4 个系列（CBBC 柱 / CBBC 街货总值 / CBBC 街货总量 / CBBC 加权行权价）
- **两图共用同一批到期日 X 轴**，开启 `axisPointer.link` 使十字线跨 grid 联动，鼠标悬停时两图同列对齐。
- **两图各自一组 checkbox 控制面板**，就地显示（窝轮图下方 8 个、CBBC 图下方 4 个），不设统一面板。
- **窝轮图高度更大**：系列数（8）显著多于 CBBC 图（4），高度按 ~55% : ~40% 分配，剩余间隙作为图间留白。
- **Y 轴量纲明确标注**：窝轮图的街货量轴标为"街货量(正股数)"，CBBC 图标为"街货总量(份)"，行权价轴保持"加权行权价"。
- **统计曲线样式完全保留**：点划线（街货总值）/ 实线（街货量）/ 虚线（加权行权价）在对应图中保持不变。
- **组件拆分为 3 个文件**：`ExpiryDistribution.tsx` 作为容器负责分发数据与联动；新增 `ExpiryDistributionWarrant.tsx` 与 `ExpiryDistributionCBBC.tsx` 分别承载两张图，以支持后续独立演化。
- **同步调整顶部汇总卡片顺序**：从"CBBC 左 / 窝轮右"改为"窝轮左 / CBBC 右"，使看板从上到下的阅读顺序统一为"窝轮 → CBBC"。

## 功能 (Capabilities)

### 新增功能

（无）

### 修改功能

- `dashboard-ui`: 到期分布曲线从单图单 grid 拆分为双图双 grid；checkbox 面板拆分为两组；顶部汇总卡片顺序调整为窝轮先、CBBC 后。

## 影响

- **代码**：
  - `client/src/components/charts/ExpiryDistribution.tsx`（重构为容器）
  - `client/src/components/charts/ExpiryDistributionWarrant.tsx`（新增）
  - `client/src/components/charts/ExpiryDistributionCBBC.tsx`（新增）
  - 看板页容器（汇总卡片顺序调整）
- **数据层**：无需变更，现有 `ExpiryDistributionItem[]` 已同时承载两类产品字段。
- **API / 后端**：无影响。
- **依赖**：无新增依赖，继续使用 ECharts 多 grid + `axisPointer.link`。
