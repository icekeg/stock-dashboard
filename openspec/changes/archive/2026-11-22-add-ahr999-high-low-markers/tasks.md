## 1. 后端 OHLC 数据

- [x] 1.1 增加 BTC OHLC 类型、独立缓存路径和 Binance 日线 high/low 解析
- [x] 1.2 实现按 UTC 日期查询、缓存命中和原子写入
- [x] 1.3 新增 `/api/bitcoin/ahr999/ohlc` 路由并校验日期边界

## 2. 页面标记状态

- [x] 2.1 增加日期、高低类型选择和 OHLC 加载/错误状态
- [x] 2.2 实现多标记添加、同日高低共存、替换、删除和清空
- [x] 2.3 刷新后保留标记配置并重新计算对应 AHR999

## 3. 图表联动

- [x] 3.1 增加 high/low 价格与 AHR999 scatter 标记、颜色和日期辅助线
- [x] 3.2 将可见标记纳入双轴缩放范围和 Tooltip
- [x] 3.3 覆盖空 ma200、缩放移出标记和多标记日期对齐边界

## 4. 文档与验证

- [x] 4.1 更新 README 与 PROJECT_GUIDE 的 OHLC 标记说明
- [x] 4.2 增加 OHLC 解析、标记计算和状态回归测试
- [x] 4.3 运行 client/server/MCP 构建、既有测试和 OpenSpec 严格校验

