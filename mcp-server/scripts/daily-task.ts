/**
 * 港股衍生品数据刷新 + 快照截取脚本
 * 判断今天是否为港股交易日，如果是则执行任务
 */

import { refreshData, takeSnapshot } from '../src/service.js';
import { hongKongDateString, hongKongDayOfWeek } from '../../shared/date.js';

// 港交所公众假期（需要定期更新）
const HK_HOLIDAYS: string[] = [
  '2026-01-01', '2026-01-29', '2026-01-30', '2026-01-31',
  '2026-04-03', '2026-04-04', '2026-04-06',
  '2026-04-29', '2026-05-01', '2026-05-25',
  '2026-06-19', '2026-07-01',
  '2026-10-02', '2026-10-07', '2026-10-26',
  '2026-12-25', '2026-12-26',
];

function isTradingDay(): boolean {
  const now = new Date();
  const dayOfWeek = hongKongDayOfWeek(now); // 0=周日, 6=周六
  
  // 1. 周末不交易
  if (dayOfWeek === 0 || dayOfWeek === 6) {
    console.log(`[跳过] 今天是非交易日（周末）`);
    return false;
  }
  
  // 2. 公众假期不交易
  const todayStr = hongKongDateString(now);
  if (HK_HOLIDAYS.includes(todayStr)) {
    console.log(`[跳过] 今天是非交易日（公众假期: ${todayStr}）`);
    return false;
  }
  
  console.log(`[执行] 今天是港股交易日 (${todayStr})`);
  return true;
}

async function main() {
  console.log('=== 港股衍生品数据刷新任务 ===');
  console.log(`执行时间: ${new Date().toISOString()}`);
  
  if (!isTradingDay()) {
    process.exit(0);
  }
  
  try {
    // Step 1: 刷新数据
    console.log('\n[Step 1/2] 刷新衍生品数据...');
    const refreshResult = await refreshData('all');
    
    if (!refreshResult.success) {
      throw new Error(`刷新失败: ${refreshResult.message}`);
    }
    console.log(`✅ 刷新成功: CBBC=${refreshResult.cbbcCount}条, Warrant=${refreshResult.warrantCount}条`);
    
    // Step 2: 截取腾讯（00700）快照
    console.log('\n[Step 2/2] 截取腾讯（00700）快照...');
    const snapshotResult = await takeSnapshot({ underlying: '00700' });
    
    if (!snapshotResult.success) {
      throw new Error(`快照失败: ${snapshotResult.message}`);
    }
    console.log(`✅ 快照成功 (${snapshotResult.date}):`);
    for (const snap of snapshotResult.snapshots) {
      console.log(`   - ${snap.chartType}: ${snap.filename}`);
    }
    
    console.log('\n=== 任务完成 ===');
    process.exit(0);
  } catch (error) {
    console.error('\n❌ 任务失败:', error);
    process.exit(1);
  }
}

main();
