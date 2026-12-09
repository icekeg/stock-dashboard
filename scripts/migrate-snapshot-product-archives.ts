import { repairSnapshotArchives, RepairOptions } from '../server/src/services/snapshotRepair';

async function main() {
  const options: RepairOptions = {};
  const args = process.argv.slice(2);
  for (let index = 0; index < args.length; index++) {
    const argument = args[index];
    if (argument === '--apply') options.apply = true;
    else if (argument === '--from' || argument === '--to' || argument === '--underlying') {
      const value = args[++index];
      if (!value || value.startsWith('--')) throw new Error(`缺少参数: ${argument}`);
      options[argument.slice(2) as 'from' | 'to' | 'underlying'] = value;
    } else throw new Error(`未知参数: ${argument}`);
  }
  console.log(JSON.stringify(await repairSnapshotArchives(process.env.PROJECT_ROOT || process.cwd(), options), null, 2));
}

main().catch(error => {
  console.error(`快照修复失败: ${(error as Error).message}`);
  process.exitCode = 1;
});
