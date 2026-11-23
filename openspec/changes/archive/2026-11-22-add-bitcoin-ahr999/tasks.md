## 1. 规格与共享计算

- [x] 1.1 创建 Bitcoin AHR999 变更产物并完成 OpenSpec 校验
- [x] 1.2 新增 BTC 日线、AHR999 点和计算常量的 shared 类型
- [x] 1.3 实现可复现的 200 日均线、年龄拟合值和 AHR999 序列计算

## 2. 后端数据服务

- [x] 2.1 新增独立 Bitcoin 缓存目录、历史 CSV 读取和 Binance 日线客户端
- [x] 2.2 实现历史种子初始化、最近 5 天增量回补、全量重算和原子缓存写入
- [x] 2.3 实现更新 Promise 复用、stale 降级和首次无缓存 503 行为
- [x] 2.4 新增 `/api/bitcoin/ahr999` 路由并接入 Express

## 3. 前端独立分类

- [x] 3.1 将港股页面提取为独立组件并增加市场切换入口
- [x] 3.2 新增 Bitcoin 页面和独立加载/错误/来源状态
- [x] 3.3 新增 AHR999 ECharts 日线曲线及日期、价格、指标 tooltip
- [x] 3.4 新增 Bitcoin API 客户端，不复用港股数据 Hook

## 4. 测试与文档

- [x] 4.1 增加 AHR999 计算和 CSV 种子解析回归测试
- [x] 4.2 增加数据日期边界、空缓存降级和序列唯一性测试
- [x] 4.3 构建 client、server、MCP 并运行既有回归测试
- [x] 4.4 启动生产后端验证 `/api/health` 和 `/api/bitcoin/ahr999`
- [x] 4.5 更新 README 与 PROJECT_GUIDE.md 的 Bitcoin 数据源、UTC 口径和许可说明

