import { Router, Request, Response } from 'express';
import { getAhr999Data, getBitcoinOhlc, BitcoinOhlcError } from '../services/bitcoinService';

export const bitcoinRouter = Router();

bitcoinRouter.get('/ahr999', async (req: Request, res: Response) => {
  try {
    const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
    res.json(await getAhr999Data(forceRefresh));
  } catch (error) {
    console.error('Bitcoin AHR999 error:', error);
    res.status(503).json({
      error: '比特币 AHR999 数据不可用',
      message: (error as Error).message,
    });
  }
});

bitcoinRouter.get('/ahr999/ohlc', async (req: Request, res: Response) => {
  try {
    const date = typeof req.query.date === 'string' ? req.query.date : '';
    const result = await getBitcoinOhlc(date);
    res.json(result);
  } catch (error) {
    const status = error instanceof BitcoinOhlcError ? error.statusCode : 503;
    console.error('Bitcoin OHLC error:', error);
    res.status(status).json({
      error: '比特币日线 OHLC 数据不可用',
      message: (error as Error).message,
    });
  }
});

