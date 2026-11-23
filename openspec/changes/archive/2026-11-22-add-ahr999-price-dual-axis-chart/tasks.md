## 1. 图表数据与双轴

- [x] 1.1 将图表数据改为使用完整日期序列，保留前 199 个 AHR999 空值
- [x] 1.2 增加 BTC 收盘价 series 和右侧价格 yAxis，保留左侧 AHR999 轴与参考线
- [x] 1.3 实现日期对齐的双曲线 Tooltip 和价格/指标格式化

## 2. 缩放与轴范围

- [x] 2.1 增加 slider/inside dataZoom 并让两条曲线共享可见日期范围
- [x] 2.2 实现可见区间 min/max、留白和最小跨度计算，响应 datazoom 动态更新双轴
- [x] 2.3 覆盖空指标区间、常量区间和重复 datazoom 更新等边界行为

## 3. 文档与验证

- [x] 3.1 更新 README 与 PROJECT_GUIDE 的双轴价格曲线和缩放说明
- [x] 3.2 运行回归测试、client/server/MCP 构建和 OpenSpec 严格校验
- [x] 3.3 检查 Bitcoin 页面图表交互和港股页面未受影响

