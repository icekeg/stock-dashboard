## 设计概述

新增后端历史整理服务，以当前正股代码为参数扫描 data/cache/warrant_YYYY-MM-DD.csv。每个缓存日期只筛选 UL 等于当前正股且 Maturity 等于文件日期的窝轮；没有记录则仅在 manifest 中记为 empty，不生成日期数据文件。有记录时保存精简产品字段、当天正股价格和聚合统计到 data/expiry-warrant-history/<underlying>/expiry_warrant_<date>.json。

manifest.json 保存每个源文件的大小和修改时间。同步请求只处理新增或发生变化的源文件，使用临时文件原子替换；同一正股的并发同步通过内存锁串行化。历史读取 API 只读取持久化目录，不直接读取缓存，也不调用图表快照接口。

前端在 HistoricalExpiryWarrantChart 标题控制区域提供“到期日信息”按钮；按钮使用当前选中正股，显示同步进度和结果。ExpiryDistribution 保留数据日期 select 和历史产品切换逻辑，历史表位于窝轮到期分布曲线之后，窝轮/牛熊证图继续接收页面当前筛选数据。

容器下方新增 HistoricalExpiryWarrantChart，读取持久化历史数据并按 sourceDate 展示七个系列：认购证数量、认沽证数量、购轮街货(正股数)、沽轮街货(正股数)、购轮加权行权价、沽轮加权行权价、正股价格。数量使用柱图，街货使用实线，加权行权价和正股价格共用右侧价格轴。历史表支持分类轴缩放、折叠状态和系列显示持久化，正股切换时重新读取对应目录。

## 持久化格式

记录文件包含 sourceDate、underlying、underlyingPrice、products 和 stats。stats 由当天到期产品计算，原始 products 用于 tooltip 明细或后续重新计算。文件不存在时历史表显示暂无历史到期数据。

## 兼容性

保留已有 underlying-price-at-dates API 供其他调用兼容，但实时到期图不再使用日期下拉。现有折叠、缩放、系列显隐和图表快照逻辑不变。

