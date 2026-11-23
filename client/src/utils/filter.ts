import { DerivativeProduct, FilterCriteria } from '../../../shared/types';
import { hongKongDateString } from '../../../shared/date';

/**
 * 根据筛选条件过滤产品列表
 * 所有条件之间为 AND（交集）关系
 */
export function filterProducts(
  products: DerivativeProduct[],
  criteria: FilterCriteria,
  referenceDate?: string | null,
): DerivativeProduct[] {
  const today = referenceDate === null ? null : (referenceDate || hongKongDateString());

  return products.filter(product => {
    // 1. 产品大类筛选
    if (criteria.categories.length > 0 && !criteria.categories.includes(product.category)) {
      return false;
    }

    // 2. 产品类型筛选
    if (criteria.types.length > 0 && !criteria.types.includes(product.type)) {
      return false;
    }

    // 3. 行使价区间筛选
    if (criteria.strikePriceMin !== undefined && product.strikePrice < criteria.strikePriceMin) {
      return false;
    }
    if (criteria.strikePriceMax !== undefined && product.strikePrice > criteria.strikePriceMax) {
      return false;
    }

    // 4. 收回价区间筛选（仅对 CBBC 生效）
    if (product.category === 'cbbc' && (criteria.callPriceMin !== undefined || criteria.callPriceMax !== undefined)) {
      if (product.callPrice === undefined) return false;
      if (criteria.callPriceMin !== undefined && product.callPrice < criteria.callPriceMin) {
        return false;
      }
      if (criteria.callPriceMax !== undefined && product.callPrice > criteria.callPriceMax) {
        return false;
      }
    }

    // 5. 到期日区间筛选（仅当用户显式设置时才过滤，默认显示所有未到期产品）
    if (criteria.maturityDateStart && product.maturityDate < criteria.maturityDateStart) {
      return false;
    }
    if (!criteria.maturityDateStart && today && product.maturityDate < today) {
      return false;
    }
    if (criteria.maturityDateEnd && product.maturityDate > criteria.maturityDateEnd) {
      return false;
    }

    return true;
  });
}

/**
 * 将筛选条件序列化为 URL 查询参数
 */
export function serializeFilters(criteria: FilterCriteria): URLSearchParams {
  const params = new URLSearchParams();

  if (criteria.categories.length > 0 && criteria.categories.length < 2) {
    params.set('category', criteria.categories.join(','));
  }
  if (criteria.types.length > 0 && criteria.types.length < 4) {
    params.set('type', criteria.types.join(','));
  }
  if (criteria.strikePriceMin !== undefined) params.set('strikeMin', String(criteria.strikePriceMin));
  if (criteria.strikePriceMax !== undefined) params.set('strikeMax', String(criteria.strikePriceMax));
  if (criteria.callPriceMin !== undefined) params.set('callMin', String(criteria.callPriceMin));
  if (criteria.callPriceMax !== undefined) params.set('callMax', String(criteria.callPriceMax));
  if (criteria.maturityDateStart) params.set('matStart', criteria.maturityDateStart);
  if (criteria.maturityDateEnd) params.set('matEnd', criteria.maturityDateEnd);

  return params;
}

/**
 * 从 URL 查询参数反序列化筛选条件
 */
export function deserializeFilters(params: URLSearchParams): Partial<FilterCriteria> {
  const result: Partial<FilterCriteria> = {};

  const category = params.get('category');
  if (category) {
    result.categories = category.split(',') as FilterCriteria['categories'];
  }

  const type = params.get('type');
  if (type) {
    result.types = type.split(',') as FilterCriteria['types'];
  }

  const strikeMin = params.get('strikeMin');
  if (strikeMin) result.strikePriceMin = Number(strikeMin);

  const strikeMax = params.get('strikeMax');
  if (strikeMax) result.strikePriceMax = Number(strikeMax);

  const callMin = params.get('callMin');
  if (callMin) result.callPriceMin = Number(callMin);

  const callMax = params.get('callMax');
  if (callMax) result.callPriceMax = Number(callMax);

  const matStart = params.get('matStart');
  if (matStart) result.maturityDateStart = matStart;

  const matEnd = params.get('matEnd');
  if (matEnd) result.maturityDateEnd = matEnd;

  return result;
}
