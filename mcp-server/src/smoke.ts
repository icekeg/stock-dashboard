import { getChartData, querySnapshot, refreshData, takeSnapshot } from './service';

async function main() {
  const tool = process.argv[2] || 'get_chart_data';
  const underlying = process.argv[3] || '00700';

  if (tool === 'refresh_data') {
    console.log(JSON.stringify(await refreshData('all'), null, 2));
    return;
  }

  if (tool === 'take_snapshot') {
    console.log(JSON.stringify(await takeSnapshot({ underlying, chartTypes: ['callprice'] }), null, 2));
    return;
  }

  if (tool === 'query_snapshot') {
    console.log(JSON.stringify(await querySnapshot({ underlying, chartType: 'callprice' }), null, 2));
    return;
  }

  console.log(JSON.stringify(await getChartData({ underlying, chartType: 'callprice' }), null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
