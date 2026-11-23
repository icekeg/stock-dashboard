## 1. 标记模型与持久化

- [x] 1.1 扩展 marker kind 支持 custom，并增加 localStorage hydration、校验和同步
- [x] 1.2 恢复 high/low 时补取 OHLC，刷新数据后重新计算所有 marker AHR999
- [x] 1.3 完成单标记删除、清空和同 key 替换的持久化行为

## 2. 图表交互

- [x] 2.1 增加图表日期 click 回调并同步页面日期选择
- [x] 2.2 添加标记后保持当前缩放跨度，将最新日期居中
- [x] 2.3 增加 custom 双轴 scatter、Tooltip 和缩放范围适配

## 3. 页面功能

- [x] 3.1 增加 custom 类型选择和指定日期价格输入校验
- [x] 3.2 展示恢复后的标记列表、来源和单个删除按钮

## 4. 文档与验证

- [x] 4.1 更新 README 与 PROJECT_GUIDE 的持久化、日期点击和 custom 标记说明
- [x] 4.2 增加 marker 持久化、公式和缩放辅助函数回归测试
- [x] 4.3 运行 client/server/MCP 构建、接口回归和 OpenSpec 严格校验

