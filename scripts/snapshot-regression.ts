import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { spawn, ChildProcess } from 'node:child_process';
import { createSnapshotStore } from '../server/src/services/snapshotStore';
import { repairSnapshotArchives } from '../server/src/services/snapshotRepair';
import { snapshotDetailsMessage } from '../shared/snapshot';
import { calcExpiryComparison } from '../shared/analytics';

async function main() {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'stock-snapshot-test-'));
  const previousRoot = process.env.PROJECT_ROOT;
  process.env.PROJECT_ROOT = root;
  let server: ChildProcess | undefined;
  let serverLog = '';
  try {
    const cacheDir = path.join(root, 'data/cache');
    await fs.mkdir(cacheDir, { recursive: true });
    const sourceDate = '2026-12-02';
    const cbbcCsv = 'CBBC Code\tUL\tBull/Bear\tStrike\tCall Level\tMaturity\tListing\tTotal Issue Size\tO/S (%)\tEntitlement Ratio\tUL Price\n60001\t00700\tBull\t295\t295\t2027-01-01\t2026-01-01\t10000\t50\t10\t300\n60002\t00700\tBear\t305\t305\t2027-01-01\t2026-01-01\t10000\t40\t10\t300';
    const warrantCsv = 'DW Code\tUL\tCall/Put\tStrike\tMaturity\tListing\tTotal Issue Size\tO/S (%)\tEntitlement Ratio\tUL Price\n10001\t00700\tCall\t303\t2027-01-01\t2026-01-01\t10000\t20\t10\t300\n10002\t00700\tPut\t297\t2027-02-01\t2026-01-01\t10000\t30\t10\t300\n10003\t00005\tCall\t80\t2027-02-01\t2026-01-01\t10000\t50\t10\t80';
    await fs.writeFile(path.join(cacheDir, `cbbc_${sourceDate}.csv`), cbbcCsv);
    await fs.writeFile(path.join(cacheDir, `warrant_${sourceDate}.csv`), warrantCsv);

    // The exact entry point used by daily-task.ts, reading fresh isolated CSVs.
    const { takeSnapshot, querySnapshot, computeChartData } = await import('../mcp-server/src/service');
    const result = await takeSnapshot({ underlying: '00700', date: '2026-12-09' });
    assert.equal(result.snapshots.length, 4);
    const store = createSnapshotStore(root);
    const references = new Set<string>();
    for (const item of result.snapshots) {
      const snapshot = await store.read(item.filename);
      assert.equal(snapshot.snapshotVersion, 2);
      assert.equal(snapshot.detailsStatus, 'embedded');
      assert.equal(snapshot.products?.length, 4);
      assert.equal(snapshot.sourceCacheDate, sourceDate);
      assert.deepEqual(snapshot.dataDates, { cbbc: sourceDate, warrant: sourceDate });
      assert.deepEqual(snapshot.data, computeChartData(item.chartType, snapshot.products!));
      references.add(snapshot.productArchive!);
      const mcpRead = await querySnapshot({ underlying: '00700', chartType: item.chartType, date: '2026-12-09' });
      assert.deepEqual((mcpRead as any).products, snapshot.products);
    }
    assert.equal(references.size, 1);
    assert.equal((await fs.readdir(path.join(store.directory, 'products'))).length, 1);
    await takeSnapshot({ underlying: '00700', date: '2026-12-09' });
    assert.equal((await fs.readdir(path.join(store.directory, 'products'))).length, 1);
    const snapshot = await store.read(result.snapshots[0].filename);
    assert.equal(calcExpiryComparison(snapshot.products!, 'put', 'bull', 290, 310)[0].warrantCount, 1);
    assert.equal(calcExpiryComparison(snapshot.products!, 'call', 'bear', 290, 310)[0].warrantCount, 1);
    for (const bin of snapshot.data) {
      for (const type of ['bull', 'bear'] as const) {
        assert.equal(snapshot.products!.filter(p => p.type === type && p.callPrice! >= bin.rangeMin && p.callPrice! < bin.rangeMax).length, bin[`${type}Count`]);
      }
    }

    // HTTP reads the exact files written by MCP; hand-written snapshots share the store.
    const port = await new Promise<number>((resolve, reject) => {
      const probe = net.createServer();
      probe.once('error', reject);
      probe.listen(0, '127.0.0.1', () => {
        const value = (probe.address() as net.AddressInfo).port;
        probe.close(() => resolve(value));
      });
    });
    server = spawn(process.execPath, ['--import', 'tsx', 'server/src/index.ts'], {
      cwd: process.cwd(), env: { ...process.env, SERVER_PORT: String(port) }, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
    });
    server.stdout?.on('data', data => { serverLog += data; });
    server.stderr?.on('data', data => { serverLog += data; });
    const baseUrl = `http://127.0.0.1:${port}/api`;
    let ready = false;
    for (let attempt = 0; attempt < 100; attempt++) {
      try { if ((await fetch(`${baseUrl}/health`)).ok) { ready = true; break; } } catch { /* starting */ }
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    assert.ok(ready, `HTTP server did not start: ${serverLog}`);
    for (const item of result.snapshots) {
      const response = await fetch(`${baseUrl}/snapshots/${item.filename}`);
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), await store.read(item.filename));
    }
    const post = await fetch(`${baseUrl}/snapshots`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chartType: 'callprice', underlying: '00700', timestamp: '2026-12-10', data: snapshot.data, products: snapshot.products, dataDates: snapshot.dataDates, osPctMin: 0, osPctMax: 100 }) });
    assert.equal(post.status, 200);
    assert.equal((await store.read('callprice_00700_2026-12-10.json')).products?.length, 4);
    assert.equal((await store.read('callprice_00700_2026-12-10.json')).productArchive, snapshot.productArchive);
    assert.equal((await store.read('callprice_00700_2026-12-10.json')).sourceCacheDate, sourceDate);
    assert.equal((await fetch(`${baseUrl}/snapshots/invalid.json`)).status, 400);
    await assert.rejects(store.read('../bad.json'));

    // Missing or tampered archives are never returned as empty, valid products.
    const archivePath = path.join(store.directory, 'products', snapshot.productArchive!);
    const archiveOriginal = await fs.readFile(archivePath, 'utf8');
    await fs.writeFile(archivePath, '{invalid');
    assert.equal((await store.read(result.snapshots[0].filename)).detailsStatus, 'unavailable');
    await fs.writeFile(archivePath, JSON.stringify({ ...JSON.parse(archiveOriginal), sourceCacheDate: '2026-12-01' }));
    assert.equal((await store.read(result.snapshots[0].filename)).detailsStatus, 'unavailable');
    const oldArchive = JSON.parse(archiveOriginal);
    delete oldArchive.dataDates;
    await fs.writeFile(archivePath, JSON.stringify(oldArchive));
    assert.equal((await store.read(result.snapshots[0].filename)).detailsStatus, 'embedded');
    await fs.writeFile(archivePath, archiveOriginal);
    const mixed = await store.save({ chartType: 'callprice', underlying: '00700', timestamp: '2026-12-11', data: snapshot.data, products: snapshot.products, dataDates: { cbbc: sourceDate, warrant: '2026-12-03' } });
    assert.equal(mixed.snapshot.sourceCacheDate, undefined);
    assert.deepEqual(mixed.snapshot.dataDates, { cbbc: sourceDate, warrant: '2026-12-03' });

    // Legacy repair must preserve aggregates, back up bytes, and be idempotent.
    const legacyName = 'callprice_00700_2026-12-02.json';
    const legacy = { chartType: 'callprice', underlying: '00700', timestamp: sourceDate, data: snapshot.data, osPctMin: 0, osPctMax: 100, dataDates: { cbbc: sourceDate, warrant: sourceDate } };
    const original = JSON.stringify(legacy);
    await fs.writeFile(path.join(store.directory, legacyName), original);
    assert.equal((await store.read(legacyName)).detailsStatus, 'legacy');
    const filter = { underlying: '00700', from: sourceDate, to: sourceDate };
    const preview = await repairSnapshotArchives(root, filter);
    assert.equal(preview.summary.verified, 1);
    assert.equal(preview.backupDirectory, undefined);
    assert.equal(await fs.readFile(path.join(store.directory, legacyName), 'utf8'), original);
    const applied = await repairSnapshotArchives(root, { ...filter, apply: true });
    assert.equal(applied.summary.verified, 1);
    assert.equal(await fs.readFile(path.join(applied.backupDirectory!, legacyName), 'utf8'), original);
    assert.deepEqual((await store.read(legacyName)).data, legacy.data);
    const repairedBytes = await fs.readFile(path.join(store.directory, legacyName), 'utf8');
    assert.equal((await repairSnapshotArchives(root, { ...filter, apply: true })).summary.skipped, 1);
    await fs.unlink(path.join(cacheDir, `cbbc_${sourceDate}.csv`));
    assert.equal((await repairSnapshotArchives(root, { ...filter, apply: true })).summary.skipped, 1);
    assert.equal(await fs.readFile(path.join(store.directory, legacyName), 'utf8'), repairedBytes);
    await fs.writeFile(path.join(cacheDir, `cbbc_${sourceDate}.csv`), cbbcCsv);

    const mismatchName = 'callprice_00700_2026-12-03.json';
    await fs.writeFile(path.join(store.directory, mismatchName), JSON.stringify({ ...legacy, timestamp: '2026-12-03', data: [{ ...legacy.data[0], bullCount: 999 }] }));
    const mismatch = await repairSnapshotArchives(root, { from: '2026-12-03', to: '2026-12-03', apply: true });
    assert.equal(mismatch.summary.mismatch, 1);
    assert.equal((await store.read(mismatchName)).data[0].bullCount, 999);
    assert.deepEqual((await store.read(mismatchName)).products, []);
    const missingName = 'callprice_00700_2026-12-01.json';
    await fs.writeFile(path.join(store.directory, missingName), JSON.stringify({ ...legacy, timestamp: '2026-12-01', dataDates: { cbbc: '2026-12-01', warrant: '2026-12-01' } }));
    assert.equal((await repairSnapshotArchives(root, { from: '2026-12-01', to: '2026-12-01', apply: true })).summary.missing, 1);
    assert.equal(snapshotDetailsMessage(null), null);
    assert.equal(snapshotDetailsMessage(snapshot), null);
    assert.match(snapshotDetailsMessage({ snapshotVersion: 1 })!, /旧格式/);
    assert.match(snapshotDetailsMessage(await store.read(mismatchName))!, /统计不一致/);
    assert.match(snapshotDetailsMessage(await store.read(missingName))!, /历史缓存缺失/);
    assert.match(snapshotDetailsMessage({ snapshotVersion: 2, detailsStatus: 'unavailable' })!, /归档不可用/);

    // Archive write failure must not replace an existing snapshot.
    const blockedRoot = path.join(root, 'blocked');
    const blockedStore = createSnapshotStore(blockedRoot);
    await fs.mkdir(blockedStore.directory, { recursive: true });
    await fs.writeFile(path.join(blockedStore.directory, 'products'), 'blocked');
    const blockedFile = path.join(blockedStore.directory, legacyName);
    await fs.writeFile(blockedFile, original);
    await assert.rejects(blockedStore.save({ chartType: 'callprice', underlying: '00700', timestamp: sourceDate, data: snapshot.data, products: snapshot.products }));
    assert.equal(await fs.readFile(blockedFile, 'utf8'), original);
    assert.equal((await fs.readdir(store.directory)).some(name => name.endsWith('.tmp')), false);
    console.log('snapshot regression passed: daily MCP -> v2 -> HTTP details, archive reuse, repair/backup/idempotence, failures and comparison data');
  } finally {
    if (server && server.exitCode === null) {
      const stopped = new Promise<void>(resolve => server!.once('exit', () => resolve()));
      server.kill();
      await stopped;
    }
    if (previousRoot === undefined) delete process.env.PROJECT_ROOT;
    else process.env.PROJECT_ROOT = previousRoot;
    assert.equal(path.dirname(root), path.resolve(os.tmpdir()));
    assert.ok(path.basename(root).startsWith('stock-snapshot-test-'));
    await fs.rm(root, { recursive: true, force: true });
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
