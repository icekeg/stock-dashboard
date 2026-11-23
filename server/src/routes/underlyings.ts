import { Router, Request, Response } from 'express';
import { fetchUnderlyings } from '../services/hkexService';

export const underlyingsRouter = Router();

/**
 * GET /api/underlyings
 * 返回所有可用正股列表及产品数量
 */
underlyingsRouter.get('/underlyings', async (_req: Request, res: Response) => {
  try {
    const underlyings = await fetchUnderlyings();
    res.json({
      data: underlyings,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Underlyings error:', error);
    res.status(503).json({
      error: '正股列表不可用',
      message: (error as Error).message,
    });
  }
});
