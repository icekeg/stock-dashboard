import iconv from 'iconv-lite';
import { DerivativeProduct, ProductType, ProductCategory } from '../../../shared/types';

/**
 * 检测并解码 CSV 数据（支持 UTF-16 LE / UTF-8 / Big5）
 * HKEX 的 CSV 文件实际使用 UTF-16 LE 编码（BOM: FF FE）
 */
function decodeCSV(buffer: Buffer): string {
  // 检测 BOM（Byte Order Mark）
  if (buffer.length >= 2 && buffer[0] === 0xFF && buffer[1] === 0xFE) {
    // UTF-16 LE BOM — HKEX CSV 文件使用此编码
    return iconv.decode(buffer, 'utf-16le');
  }
  if (buffer.length >= 2 && buffer[0] === 0xFE && buffer[1] === 0xFF) {
    // UTF-16 BE BOM
    return iconv.decode(buffer, 'utf-16be');
  }
  if (buffer.length >= 3 && buffer[0] === 0xEF && buffer[1] === 0xBB && buffer[2] === 0xBF) {
    // UTF-8 BOM
    return buffer.toString('utf-8').substring(1); // 跳过 BOM
  }

  // 尝试 UTF-8 解码
  const utf8 = buffer.toString('utf-8');
  // 如果包含乱码特征（常见 Big5 编码），尝试 Big5
  if (utf8.includes('�') || utf8.includes('\ufffd')) {
    return iconv.decode(buffer, 'big5');
  }
  return utf8;
}

/**
 * 检测 CSV 文本的分隔符（Tab 或逗号）
 * HKEX 数据使用 Tab 分隔
 */
function detectDelimiter(text: string): string {
  // 取前几行检测
  const firstLines = text.split('\n').slice(0, 5).join('\n');
  const tabCount = (firstLines.match(/\t/g) || []).length;
  const commaCount = (firstLines.match(/,/g) || []).length;
  return tabCount > commaCount ? '\t' : ',';
}

/**
 * 解析 CSV/TSV 文本为行数组（自动检测 Tab/逗号分隔，处理引号内换行和分隔符）
 */
function parseCSVLines(text: string): string[][] {
  const delimiter = detectDelimiter(text);
  const lines: string[][] = [];
  let current = '';
  let inQuotes = false;
  const rows: string[] = [];

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '"') {
      if (inQuotes && text[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === '\n' && !inQuotes) {
      rows.push(current);
      current = '';
    } else if (char === '\r' && !inQuotes) {
      // skip \r
    } else {
      current += char;
    }
  }
  if (current.trim()) rows.push(current);

  for (const row of rows) {
    const fields: string[] = [];
    let field = '';
    let inQ = false;
    for (let i = 0; i < row.length; i++) {
      const c = row[i];
      if (c === '"') {
        if (inQ && row[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQ = !inQ;
        }
      } else if (c === delimiter && !inQ) {
        fields.push(field.trim());
        field = '';
      } else {
        field += c;
      }
    }
    fields.push(field.trim());
    lines.push(fields);
  }

  return lines;
}

/**
 * 在表头中查找匹配的列索引（大小写不敏感）
 * 优先精确匹配（trim 后完全相等），再尝试部分匹配（includes）
 */
function findColumnIndex(headers: string[], ...patterns: string[]): number {
  // 第一轮：精确匹配（trim + toLowerCase 后完全相等）
  for (const pattern of patterns) {
    const idx = headers.findIndex(h =>
      h.toLowerCase().trim() === pattern.toLowerCase()
    );
    if (idx !== -1) return idx;
  }
  // 第二轮：部分匹配（跳过长度 <= 2 的 pattern，避免短词如 'ul' 误匹配 'Bull' 等）
  for (const pattern of patterns) {
    if (pattern.length <= 2) continue; // 短 pattern 只做精确匹配
    const idx = headers.findIndex(h =>
      h.toLowerCase().includes(pattern.toLowerCase())
    );
    if (idx !== -1) return idx;
  }
  return -1;
}

/**
 * 安全解析数值
 */
function parseNumber(val: string | undefined): number {
  if (!val) return 0;
  const cleaned = val.replace(/,/g, '').trim();
  const num = parseFloat(cleaned);
  return isNaN(num) ? 0 : num;
}

/**
 * 标准化日期格式为 YYYY-MM-DD
 */
function parseDate(val: string | undefined): string {
  if (!val) return '';
  const trimmed = val.trim();

  // 已经是 YYYY-MM-DD 格式
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;

  // DD/MM/YYYY 格式
  const dmyMatch = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (dmyMatch) {
    return `${dmyMatch[3]}-${dmyMatch[2].padStart(2, '0')}-${dmyMatch[1].padStart(2, '0')}`;
  }

  // DD-MM-YYYY 格式（连字符分隔的纯数字日期，如 11-03-2026）— HKEX CSV 使用此格式
  const dmyDashMatch = trimmed.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
  if (dmyDashMatch) {
    return `${dmyDashMatch[3]}-${dmyDashMatch[2].padStart(2, '0')}-${dmyDashMatch[1].padStart(2, '0')}`;
  }

  // YYYY/MM/DD 格式
  const ymdMatch = trimmed.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
  if (ymdMatch) {
    return `${ymdMatch[1]}-${ymdMatch[2].padStart(2, '0')}-${ymdMatch[3].padStart(2, '0')}`;
  }

  // DD-MMM-YYYY 格式 (如 03-Apr-2026)
  const monthMap: Record<string, string> = {
    jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
    jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12',
  };
  const dMyMatch = trimmed.match(/^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/);
  if (dMyMatch) {
    const month = monthMap[dMyMatch[2].toLowerCase()];
    if (month) return `${dMyMatch[3]}-${month}-${dMyMatch[1].padStart(2, '0')}`;
  }

  return trimmed;
}

// ========== CBBC 解析 ==========

/**
 * 解析 CBBC CSV Buffer 为 DerivativeProduct 数组
 */
export function parseCBBCcsv(buffer: Buffer): { products: DerivativeProduct[]; warnings: string[] } {
  const text = decodeCSV(buffer);
  const rows = parseCSVLines(text);
  const warnings: string[] = [];
  const products: DerivativeProduct[] = [];

  if (rows.length === 0) return { products, warnings: ['CSV 为空'] };

  // 跳过可能的标题行（非表头行），找到真正的表头
  // HKEX CBBC CSV 前两行是说明文字，第三行才是表头（含 "CBBC Code"）
  let headerIdx = 0;
  for (let i = 0; i < Math.min(rows.length, 10); i++) {
    const row = rows[i];
    if (row.some(cell => {
      const lower = cell.toLowerCase();
      return lower.includes('cbbc code') || lower.includes('stock code') || lower.includes('dw code') || lower === 'code';
    })) {
      headerIdx = i;
      break;
    }
  }

  const headers = rows[headerIdx];
  // HKEX CBBC CSV 表头: CBBC Code | Issuer | UL | Bull/Bear | CBBC Type | ...
  const codeIdx = findColumnIndex(headers, 'cbbc code', 'stock code', 'code');
  const nameIdx = findColumnIndex(headers, 'stock name', 'name', 'stock short name');
  const typeIdx = findColumnIndex(headers, 'bull/bear', 'type');
  const underlyingIdx = findColumnIndex(headers, 'ul', 'underlying', 'underlying stock');
  const issuerIdx = findColumnIndex(headers, 'issuer');
  const strikeIdx = findColumnIndex(headers, 'strike level', 'strike', 'strike price');
  const callPriceIdx = findColumnIndex(headers, 'call level', 'call price', 'callable');
  const maturityIdx = findColumnIndex(headers, 'maturity', 'maturity date', 'expiry');
  const listingIdx = findColumnIndex(headers, 'listing', 'listing date');
  const outstandingQtyIdx = findColumnIndex(headers, 'o/s (%)', 'outstanding qty', 'outstanding', 'os qty');
  const outstandingPctIdx = findColumnIndex(headers, 'o/s (%)', 'outstanding %', 'os %', 'outstanding pct');
  const turnoverIdx = findColumnIndex(headers, 't/o', 'turnover');
  const lastPriceIdx = findColumnIndex(headers, 'closing price', 'last price', 'price', 'close');
  const ratioIdx = findColumnIndex(headers, 'entitlement ratio', 'entitlement', 'ratio', 'ent. ratio');
  const issueSizeIdx = findColumnIndex(headers, 'total issue size', 'issue size', 'total issued');
  const underlyingPriceIdx = findColumnIndex(headers, 'ul price', 'underlying price');

  console.error(`  CBBC CSV 表头检测: ${headers.length} 列, underlying 列索引=${underlyingIdx}, code 列索引=${codeIdx}, type 列索引=${typeIdx}, issueSize 列索引=${issueSizeIdx}`);

  for (let i = headerIdx + 1; i < rows.length; i++) {
    const row = rows[i];
    if (row.length < 3 || row.every(cell => !cell.trim())) continue;

    try {
      const typeRaw = (row[typeIdx] || '').trim().toLowerCase();
      let type: ProductType;
      if (typeRaw.includes('bull') || typeRaw === 'bull' || typeRaw === 'b') {
        type = 'bull';
      } else if (typeRaw.includes('bear') || typeRaw === 'bear') {
        type = 'bear';
      } else {
        warnings.push(`行 ${i + 1}: 未知类型 "${typeRaw}"，已跳过`);
        continue;
      }

      const code = (row[codeIdx] || '').trim();
      if (!code) {
        warnings.push(`行 ${i + 1}: 缺少产品代码，已跳过`);
        continue;
      }

      const issueSize = issueSizeIdx >= 0 ? parseNumber(row[issueSizeIdx]) : 0;
      const outstandingPct = parseNumber(row[outstandingPctIdx]);
      // 真实街货量 = 发行总量 × 街货百分比 / 100
      const outstandingQty = issueSize > 0 ? Math.round(issueSize * outstandingPct / 100) : parseNumber(row[outstandingQtyIdx]);

      products.push({
        code,
        name: (row[nameIdx] || '').trim(),
        type,
        category: 'cbbc' as ProductCategory,
        underlying: (row[underlyingIdx] || '').trim(),
        underlyingPrice: underlyingPriceIdx >= 0 ? parseNumber(row[underlyingPriceIdx]) || undefined : undefined,
        issuer: (row[issuerIdx] || '').trim(),
        strikePrice: parseNumber(row[strikeIdx]),
        callPrice: callPriceIdx >= 0 ? parseNumber(row[callPriceIdx]) : undefined,
        maturityDate: parseDate(row[maturityIdx]),
        listingDate: parseDate(row[listingIdx]),
        issueSize,
        outstandingQty,
        outstandingPct,
        turnover: parseNumber(row[turnoverIdx]),
        lastPrice: parseNumber(row[lastPriceIdx]),
        entitlementRatio: parseNumber(row[ratioIdx]),
      });
    } catch (err) {
      warnings.push(`行 ${i + 1}: 解析错误 - ${(err as Error).message}`);
    }
  }

  return { products, warnings };
}

// ========== Warrant 解析 ==========

/**
 * 解析 Warrant CSV Buffer 为 DerivativeProduct 数组
 */
export function parseWarrantCSV(buffer: Buffer): { products: DerivativeProduct[]; warnings: string[] } {
  const text = decodeCSV(buffer);
  const rows = parseCSVLines(text);
  const warnings: string[] = [];
  const products: DerivativeProduct[] = [];

  if (rows.length === 0) return { products, warnings: ['CSV 为空'] };

  // 找到表头行
  // HKEX Warrant CSV 前两行是说明文字，第三行才是表头（含 "DW Code"）
  let headerIdx = 0;
  for (let i = 0; i < Math.min(rows.length, 10); i++) {
    const row = rows[i];
    if (row.some(cell => {
      const lower = cell.toLowerCase();
      return lower.includes('dw code') || lower.includes('cbbc code') || lower.includes('stock code') || lower === 'code';
    })) {
      headerIdx = i;
      break;
    }
  }

  const headers = rows[headerIdx];
  // HKEX Warrant CSV 表头: DW Code | Issuer | UL | Call/Put | DW Type | ...
  const codeIdx = findColumnIndex(headers, 'dw code', 'stock code', 'code');
  const nameIdx = findColumnIndex(headers, 'stock name', 'name', 'stock short name');
  const typeIdx = findColumnIndex(headers, 'call/put', 'type');
  const underlyingIdx = findColumnIndex(headers, 'ul', 'underlying', 'underlying stock');
  const issuerIdx = findColumnIndex(headers, 'issuer');
  const strikeIdx = findColumnIndex(headers, 'strike', 'strike price', 'exercise price');
  const maturityIdx = findColumnIndex(headers, 'maturity', 'maturity date', 'expiry');
  const listingIdx = findColumnIndex(headers, 'listing', 'listing date');
  const outstandingQtyIdx = findColumnIndex(headers, 'o/s (%)', 'outstanding qty', 'outstanding', 'os qty');
  const outstandingPctIdx = findColumnIndex(headers, 'o/s (%)', 'outstanding %', 'os %', 'outstanding pct');
  const turnoverIdx = findColumnIndex(headers, 't/o', 'turnover');
  const lastPriceIdx = findColumnIndex(headers, 'closing price', 'last price', 'price', 'close');
  const ratioIdx = findColumnIndex(headers, 'entitlement ratio', 'entitlement', 'ratio', 'ent. ratio');
  const issueSizeIdx = findColumnIndex(headers, 'total issue size', 'issue size', 'total issued');
  const deltaIdx = findColumnIndex(headers, 'delta (%)', 'delta');
  const ivIdx = findColumnIndex(headers, 'implied volatility', 'iv. (%)', 'iv (%)', 'iv');
  const underlyingPriceIdx = findColumnIndex(headers, 'ul price', 'underlying price');

  console.error(`  Warrant CSV 表头检测: ${headers.length} 列, underlying 列索引=${underlyingIdx}, code 列索引=${codeIdx}, type 列索引=${typeIdx}, issueSize 列索引=${issueSizeIdx}`);

  for (let i = headerIdx + 1; i < rows.length; i++) {
    const row = rows[i];
    if (row.length < 3 || row.every(cell => !cell.trim())) continue;

    try {
      const typeRaw = (row[typeIdx] || '').trim().toLowerCase();
      let type: ProductType;
      if (typeRaw.includes('call') || typeRaw === 'call' || typeRaw === 'c') {
        type = 'call';
      } else if (typeRaw.includes('put') || typeRaw === 'put' || typeRaw === 'p') {
        type = 'put';
      } else {
        warnings.push(`行 ${i + 1}: 未知类型 "${typeRaw}"，已跳过`);
        continue;
      }

      const code = (row[codeIdx] || '').trim();
      if (!code) {
        warnings.push(`行 ${i + 1}: 缺少产品代码，已跳过`);
        continue;
      }

      const issueSize = issueSizeIdx >= 0 ? parseNumber(row[issueSizeIdx]) : 0;
      const outstandingPct = parseNumber(row[outstandingPctIdx]);
      // 真实街货量 = 发行总量 × 街货百分比 / 100
      const outstandingQty = issueSize > 0 ? Math.round(issueSize * outstandingPct / 100) : parseNumber(row[outstandingQtyIdx]);

      products.push({
        code,
        name: (row[nameIdx] || '').trim(),
        type,
        category: 'warrant' as ProductCategory,
        underlying: (row[underlyingIdx] || '').trim(),
        underlyingPrice: underlyingPriceIdx >= 0 ? parseNumber(row[underlyingPriceIdx]) || undefined : undefined,
        issuer: (row[issuerIdx] || '').trim(),
        strikePrice: parseNumber(row[strikeIdx]),
        callPrice: undefined,
        maturityDate: parseDate(row[maturityIdx]),
        listingDate: parseDate(row[listingIdx]),
        issueSize,
        outstandingQty,
        outstandingPct,
        turnover: parseNumber(row[turnoverIdx]),
        lastPrice: parseNumber(row[lastPriceIdx]),
        entitlementRatio: parseNumber(row[ratioIdx]),
        delta: deltaIdx >= 0 ? parseNumber(row[deltaIdx]) || undefined : undefined,
        impliedVolatility: ivIdx >= 0 ? parseNumber(row[ivIdx]) || undefined : undefined,
      });
    } catch (err) {
      warnings.push(`行 ${i + 1}: 解析错误 - ${(err as Error).message}`);
    }
  }

  return { products, warnings };
}

