import fs from 'fs/promises';
import { DerivativeProduct } from '../../../shared/types';
import { getDailyCacheDates, getDailyCachePath } from './cacheService';
import { parseCBBCcsv, parseWarrantCSV } from './csvParser';

export interface UnderlyingPricePoint {
  expiryDate: string;
  priceDate: string;
  price: number;
}

function choosePrice(products: DerivativeProduct[], underlying: string): number | undefined {
  const upper = underlying.trim().toUpperCase();
  const prices = products
    .filter(product => product.underlying.toUpperCase() === upper)
    .map(product => product.underlyingPrice)
    .filter((price): price is number => typeof price === 'number' && Number.isFinite(price) && price > 0);
  if (prices.length === 0) return undefined;
  prices.sort((a, b) => a - b);
  return prices[Math.floor(prices.length / 2)];
}

export async function getUnderlyingPriceAtDates(
  underlying: string,
  expiryDates: readonly string[],
): Promise<UnderlyingPricePoint[]> {
  const dates = await getDailyCacheDates();
  const productCache = new Map<string, DerivativeProduct[]>();
  const loadProducts = async (date: string): Promise<DerivativeProduct[]> => {
    const cached = productCache.get(date);
    if (cached) return cached;
    try {
      const [cbbcBuffer, warrantBuffer] = await Promise.all([
        fs.readFile(getDailyCachePath('cbbc', date)),
        fs.readFile(getDailyCachePath('warrant', date)),
      ]);
      const products = [
        ...parseCBBCcsv(cbbcBuffer).products,
        ...parseWarrantCSV(warrantBuffer).products,
      ];
      productCache.set(date, products);
      return products;
    } catch {
      productCache.set(date, []);
      return [];
    }
  };

  const result: UnderlyingPricePoint[] = [];
  for (const expiryDate of [...new Set(expiryDates)].sort()) {
    const candidates = dates
      .filter(date => date <= expiryDate)
      .sort((a, b) => b.localeCompare(a));
    for (const priceDate of candidates) {
      const price = choosePrice(await loadProducts(priceDate), underlying);
      if (price !== undefined) {
        result.push({ expiryDate, priceDate, price });
        break;
      }
    }
  }
  return result;
}
