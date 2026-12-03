'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const scriptPath = path.resolve(__dirname, 'flow-state.js');
const repoRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'multica-flow-concurrency-'));
const configDir = path.join(repoRoot, '.codex');
fs.mkdirSync(configDir, { recursive: true });
fs.writeFileSync(
  path.join(configDir, 'multica-issue-flow.json'),
  JSON.stringify({ projectId: 'concurrency-test-project' }),
  'utf8'
);

function run(args) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [scriptPath, ...args, '--repo', repoRoot], {
      windowsHide: true
    });
    let stderr = '';
    child.stderr.on('data', (chunk) => {
      stderr += chunk;
    });
    child.on('close', (status) => resolve({ status, stderr }));
  });
}

async function main() {
  try {
    const count = 20;
    const results = await Promise.all(
      Array.from({ length: count }, (_, index) =>
        run([
          'bind',
          '--chain',
          `thread-${index}:feature`,
          '--issue',
          `JAVA-${900 + index}`,
          '--issue-id',
          `uuid-${index}`,
          '--title',
          `Feature ${index}`,
          '--type',
          'feature'
        ])
      )
    );
    assert(results.every((result) => result.status === 0), results.map((result) => result.stderr).join('\n'));

    const state = JSON.parse(
      fs.readFileSync(path.join(repoRoot, '.codex', 'multica-issue-flow-state.json'), 'utf8')
    );
    assert.strictEqual(Object.keys(state.chains).length, count, 'concurrent binds must not overwrite other chains');
  } finally {
    fs.rmSync(repoRoot, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
