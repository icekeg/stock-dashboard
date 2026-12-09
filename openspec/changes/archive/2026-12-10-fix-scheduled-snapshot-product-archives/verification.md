# 验证记录（2026-12-09）

| 维度 | 结果 |
| --- | --- |
| 完整性 | 9/9 任务，两个能力的 3 项新增需求已实现 |
| 正确性 | MCP 保存、HTTP 读取、定向修复、状态提示及失败场景通过自动测试 |
| 一致性 | 所有保存入口共用 snapshotStore；先归档后快照；对照图继续复用 CBBC 快照 |

## 实现映射

- `server/src/services/snapshotStore.ts`：原子写入、归档复用及校验，兼容旧归档的单一来源日期。
- `mcp-server/src/service.ts`：takeSnapshot 一次加载产品，四图使用同一集合；querySnapshot 共用读取逻辑。
- `server/src/index.ts`：HTTP 保存与读取调用相同服务，可选源日期校验。
- `server/src/services/snapshotRepair.ts`、`scripts/migrate-snapshot-product-archives.ts`：默认预演、定向范围、逐文件备份、重算一致性验证和重复执行保护。
- `shared/snapshot.ts` 与分布/对照图组件：统一缺失原因；不回退到实时产品；对照图只显示一种空状态。

## 自动验证

- `npm test`：既有 regression 加 snapshot-regression 全部通过。
- 新增测试实际调用每日任务使用的 MCP takeSnapshot，并启动隔离 HTTP 服务读取四张快照；验证原始产品返回、统计一致、产品类型/区间筛选、两种对照统计。
- 覆盖手动 HTTP 保存归档复用、真实/混合来源日期、损坏归档、错误来源日期、旧归档兼容、路径拒绝、归档写入失败不覆盖快照。
- 修复覆盖预演不写入、原文件备份、重复执行跳过、CSV 删除后有效 v2 不降级、缺失缓存及统计不一致。
- 前端构建、server 构建、MCP 构建、MCP 协议初始化测试通过；前端仍有原有包体积和 Browserslist 提示。
- OpenSpec 全量严格校验 18/18 通过；git diff --check 通过。

## 本地数据修复结果

- 目标：00700，2026-12-02 / 03 / 04 / 07 / 08 / 09，每天四张图，共 24 个快照。
- 预演重算一致 24/24；应用后 verified 24/24；共享产品归档增加 6 份。
- 备份与报告：`data/snapshots/backups/repair-2026-12-09T13-51-45-856Z-fcf59b70/`。
- 修复后逐个读取并与备份比较，所有 `data` 完全一致。
- 范围外 512 个快照文件哈希不变；合并 SHA256：`b291359ee4b2d097bb01729e413a044f6c9c6ef44acf501f2e0af1d5aca80c38`。
- 重复应用：24 个全部 skipped，无新增备份或快照写入。
- 全目录读取校验：528 个 verified，8 个原有 missing；无 legacy / unavailable。
- 两种对照图已可基于归档数据按区间重算；特定日期和区间仍可能正常返回空集合。

## 验证边界

未进行浏览器逐图点击验收；已覆盖实际 HTTP/MCP 链路和明细筛选数据，并检查前端弹窗与状态分支。未运行会重新下载并覆盖当天生产数据的完整 daily-task；其保存入口已在隔离目录实际执行。

未发现阻断项。2026-12-10 已将三项新增需求同步至 chart-snapshot 和 snapshot-product-archive 主规范，并完成归档。
