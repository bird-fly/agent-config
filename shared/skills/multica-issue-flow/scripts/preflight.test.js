'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { compactIssue, compactProfile, loadConfig } = require('./preflight.js');

assert.deepStrictEqual(
  compactProfile({ id: 'member-1', name: '张三', email: 'hidden@example.com', onboarding_questionnaire: { large: true } }),
  { id: 'member-1', name: '张三' }
);

assert.deepStrictEqual(
  compactIssue({
    id: 'issue-1',
    identifier: 'JAVA-100',
    title: '父级需求',
    project_id: 'project-1',
    description: 'large',
    attachments: [{ large: true }]
  }),
  { id: 'issue-1', identifier: 'JAVA-100', title: '父级需求', projectId: 'project-1' }
);

assert.throws(() => compactProfile({ name: '缺少 ID' }), /missing id/i);
assert.throws(
  () => compactIssue({ id: 'issue-1', identifier: 'JAVA-100', title: '父级需求' }),
  /missing project_id/i
);

const repoRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'multica-project-config-'));
try {
  assert.throws(
    () => loadConfig(repoRoot),
    /Missing project config.*multica-issue-flow\.json/i,
    'new projects must configure their own Multica project before preflight'
  );

  const projectConfigPath = path.join(repoRoot, '.codex', 'multica-issue-flow.json');
  fs.mkdirSync(path.dirname(projectConfigPath), { recursive: true });
  fs.writeFileSync(
    projectConfigPath,
    JSON.stringify({ projectId: 'project-for-this-repo', projectName: '测试仓库' }),
    'utf8'
  );

  const config = loadConfig(repoRoot);
  assert.strictEqual(config.projectId, 'project-for-this-repo');
  assert.strictEqual(config.projectName, '测试仓库');
  assert.strictEqual(config.stateFile, '.codex/multica-issue-flow-state.json');

  const defaults = JSON.parse(
    fs.readFileSync(path.resolve(__dirname, '..', 'config.json'), 'utf8')
  );
  assert(!Object.hasOwn(defaults, 'projectId'), 'shared defaults must not contain a repository project ID');
} finally {
  fs.rmSync(repoRoot, { recursive: true, force: true });
}
