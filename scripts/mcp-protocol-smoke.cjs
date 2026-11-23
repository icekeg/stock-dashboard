const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');

const child = spawn(process.execPath, [
  path.join(__dirname, '..', 'node_modules', 'tsx', 'dist', 'cli.mjs'),
  path.join(__dirname, '..', 'mcp-server', 'src', 'index.ts'),
], { cwd: path.join(__dirname, '..'), stdio: ['pipe', 'pipe', 'pipe'] });

let stdout = '';
let stderr = '';
child.stdout.on('data', (chunk) => { stdout += chunk.toString(); });
child.stderr.on('data', (chunk) => { stderr += chunk.toString(); });

child.stdin.write(JSON.stringify({
  jsonrpc: '2.0', id: 1, method: 'initialize',
  params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'smoke', version: '1.0' } },
}) + '\n');

setTimeout(() => {
  child.kill();
  const lines = stdout.trim().split(/\r?\n/).filter(Boolean);
  assert.ok(lines.length >= 1, `no MCP response; stderr=${stderr}`);
  const response = JSON.parse(lines[0]);
  assert.equal(response.id, 1);
  assert.ok(response.result);
  console.log('MCP initialize smoke passed');
}, 1500);

child.on('error', (error) => { throw error; });
