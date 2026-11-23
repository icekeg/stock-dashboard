import { Router, Request, Response } from 'express';
import { fetchWarrantList, fetchWarrantHistory } from '../services/hkexService';

export const warrantRouter = Router();

/** 路由级超时时间（35s，略大于 HKEX 请求超时的 30s） */
const ROUTE_TIMEOUT_MS = 35000;

/**
 * GET /api/warrant/list
 * 查询参数: underlying - 正股代码（必填）
 * 只返回指定正股的窝轮产品，不支持获取全量数据
 */
warrantRouter.get('/list', async (req: Request, res: Response) => {
  const startTime = Date.now();

  // 路由级超时保护
  const timeout = setTimeout(() => {
    if (!res.headersSent) {
      console.error('⏰ Warrant list 请求超时');
      res.status(504).json({
        error: 'Warrant 数据请求超时',
        message: '数据加载超时，请稍后重试。如果是首次查询，后端正在从 HKEX 下载数据，请稍等片刻后再次查询。',
      });
    }
  }, ROUTE_TIMEOUT_MS);

  try {
    const { underlying } = req.query;

    if (!underlying || typeof underlying !== 'string' || !underlying.trim()) {
      clearTimeout(timeout);
      res.status(400).json({
        error: '缺少必填参数 underlying（正股代码）',
        message: '请提供正股代码，例如 ?underlying=HSI',
      });
      return;
    }

    const result = await fetchWarrantList();
    const fetchDone = Date.now();

    clearTimeout(timeout);
    if (res.headersSent) return;

    const products = result.products.filter(p =>
      p.underlying.toUpperCase() === underlying.trim().toUpperCase()
    );

    res.json({
      data: products,
      stale: result.stale,
      timestamp: new Date().toISOString(),
      dataDate: result.date,
    });

    console.log(`📊 Warrant list 响应完成: 数据加载 ${fetchDone - startTime}ms, 总耗时 ${Date.now() - startTime}ms, 返回 ${products.length} 条`);
  } catch (error) {
    clearTimeout(timeout);
    if (res.headersSent) return;
    console.error('Warrant list error:', error);
    res.status(503).json({
      error: 'HKEX Warrant 数据不可用',
      message: (error as Error).message,
    });
  }
});

/**
 * GET /api/warrant/history/:month
 * 参数: month - 月份（01-12）
 */
warrantRouter.get('/history/:month', async (req: Request, res: Response) => {
  const { month } = req.params;

  if (!/^(0[1-9]|1[0-2])$/.test(month)) {
    res.status(400).json({ error: '无效月份参数，必须为 01-12' });
    return;
  }

  try {
    const result = await fetchWarrantHistory(month);
    res.json({
      data: result.products,
      stale: false,
      timestamp: new Date().toISOString(),
      dataDate: `history-${month}`,
    });
  } catch (error) {
    console.error('Warrant history error:', error);
    res.status(503).json({
      error: `窝轮历史数据 (${month}) 不可用`,
      message: (error as Error).message,
    });
  }
});
