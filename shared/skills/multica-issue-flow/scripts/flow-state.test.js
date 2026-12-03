'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const scriptPath = path.resolve(__dirname, 'flow-state.js');
const repoRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'multica-flow-state-'));
const stateDir = path.join(repoRoot, '.codex');
const statePath = path.join(stateDir, 'multica-issue-flow-state.json');
const projectConfigPath = path.join(stateDir, 'multica-issue-flow.json');

fs.mkdirSync(stateDir, { recursive: true });
fs.writeFileSync(
  projectConfigPath,
  JSON.stringify({ projectId: 'project-for-this-repo', projectName: '测试仓库' }),
  'utf8'
);
fs.writeFileSync(
  statePath,
  `${JSON.stringify({ schemaVersion: 1, activeParent: { issueRef: 'JAVA-748' }, chains: {} }, null, 2)}\n`,
  'utf8'
);

function run(args) {
  return spawnSync(process.execPath, [scriptPath, ...args, '--repo', repoRoot], {
    encoding: 'utf8'
  });
}

try {
  const resolved = run(['resolve', '--chain', 'new-thread:new-feature']);
  assert.strictEqual(resolved.status, 0, resolved.stderr);
  assert(!Object.hasOwn(JSON.parse(resolved.stdout), 'activeParent'), 'resolve must not expose a parent saved by another thread');

  const shown = run(['show']);
  assert.strictEqual(shown.status, 0, shown.stderr);
  assert.strictEqual(JSON.parse(shown.stdout).config.projectId, 'project-for-this-repo');
  assert.strictEqual(
    JSON.parse(shown.stdout).statePath,
    statePath,
    'state should stay in the repository when scripts are installed globally'
  );
  assert(!Object.hasOwn(JSON.parse(shown.stdout).state, 'activeParent'), 'show should discard legacy active parent state');

  const setParent = run(['set-parent', '--parent', 'JAVA-999']);
  assert.notStrictEqual(setParent.status, 0, 'set-parent must be unavailable so future threads cannot persist a parent');

  const confirmParent = run([
    'confirm-parent',
    '--thread',
    'thread-1',
    '--chain',
    'thread-1:feature-a',
    '--no-parent',
    '--scope',
    'thread'
  ]);
  assert.strictEqual(confirmParent.status, 0, confirmParent.stderr);

  const sameThread = run(['resolve', '--thread', 'thread-1', '--chain', 'thread-1:feature-b']);
  assert.strictEqual(sameThread.status, 0, sameThread.stderr);
  assert.deepStrictEqual(JSON.parse(sameThread.stdout).parent, { mode: 'none', source: 'thread' });

  const otherThread = run(['resolve', '--thread', 'thread-2', '--chain', 'thread-2:feature-a']);
  assert.strictEqual(otherThread.status, 0, otherThread.stderr);
  assert.strictEqual(JSON.parse(otherThread.stdout).parent, null, 'parent confirmation must never cross thread boundaries');

  const initRequirement = run([
    'init-requirement',
    '--requirement',
    'thread-1:membership',
    '--thread',
    'thread-1',
    '--title',
    '会员系统',
    '--parent-mode',
    'none',
    '--umbrella-mode',
    'create',
    '--children',
    'thread-1:membership:levels,thread-1:membership:benefits'
  ]);
  assert.strictEqual(initRequirement.status, 0, initRequirement.stderr);

  const setUmbrella = run([
    'set-umbrella',
    '--requirement',
    'thread-1:membership',
    '--issue',
    'JAVA-800',
    '--issue-id',
    'umbrella-uuid'
  ]);
  assert.strictEqual(setUmbrella.status, 0, setUmbrella.stderr);

  const mismatchedUmbrella = run([
    'set-umbrella',
    '--requirement',
    'thread-1:membership',
    '--issue',
    'JAVA-800',
    '--issue-id',
    'different-umbrella-uuid'
  ]);
  assert.notStrictEqual(
    mismatchedUmbrella.status,
    0,
    'an idempotent umbrella bind must reject a mismatched UUID'
  );

  const bindChild = run([
    'bind',
    '--chain',
    'thread-1:membership:levels',
    '--issue',
    'JAVA-801',
    '--issue-id',
    'child-uuid',
    '--title',
    '会员等级',
    '--type',
    'feature',
    '--parent',
    'JAVA-800',
    '--requirement',
    'thread-1:membership'
  ]);
  assert.strictEqual(bindChild.status, 0, bindChild.stderr);

  const requirement = run([
    'resolve',
    '--thread',
    'thread-1',
    '--chain',
    'thread-1:membership:levels',
    '--requirement',
    'thread-1:membership'
  ]);
  assert.strictEqual(requirement.status, 0, requirement.stderr);
  assert.deepStrictEqual(JSON.parse(requirement.stdout).requirement.childChains, [
    'thread-1:membership:levels',
    'thread-1:membership:benefits'
  ]);
  assert.deepStrictEqual(JSON.parse(requirement.stdout).requirement.boundChildChains, [
    'thread-1:membership:levels'
  ]);

  const mismatchedIdempotentBind = run([
    'bind',
    '--chain',
    'thread-1:membership:levels',
    '--issue',
    'JAVA-801',
    '--issue-id',
    'different-child-uuid',
    '--title',
    '会员等级',
    '--type',
    'feature',
    '--parent',
    'JAVA-800',
    '--requirement',
    'thread-1:membership'
  ]);
  assert.notStrictEqual(
    mismatchedIdempotentBind.status,
    0,
    'an idempotent bind must reject mismatched immutable metadata'
  );

  const initRecoveryRequirement = run([
    'init-requirement',
    '--requirement',
    'thread-1:recovery',
    '--thread',
    'thread-1',
    '--title',
    '恢复已有绑定',
    '--parent-mode',
    'issue',
    '--external-parent',
    'JAVA-700',
    '--umbrella-mode',
    'none',
    '--children',
    'thread-1:recovery:a,thread-1:recovery:b'
  ]);
  assert.strictEqual(initRecoveryRequirement.status, 0, initRecoveryRequirement.stderr);

  const legacyChildBind = run([
    'bind',
    '--chain',
    'thread-1:recovery:a',
    '--issue',
    'JAVA-701',
    '--issue-id',
    'recovery-a-uuid',
    '--title',
    '恢复项 A',
    '--type',
    'feature',
    '--parent',
    'JAVA-700'
  ]);
  assert.strictEqual(legacyChildBind.status, 0, legacyChildBind.stderr);

  const attachLegacyChild = run([
    'bind',
    '--chain',
    'thread-1:recovery:a',
    '--issue',
    'JAVA-701',
    '--issue-id',
    'recovery-a-uuid',
    '--title',
    '恢复项 A',
    '--type',
    'feature',
    '--parent',
    'JAVA-700',
    '--requirement',
    'thread-1:recovery'
  ]);
  assert.strictEqual(attachLegacyChild.status, 0, attachLegacyChild.stderr);
  assert.strictEqual(JSON.parse(attachLegacyChild.stdout).chain.requirementId, 'thread-1:recovery');

  const conflictingBind = run([
    'bind',
    '--chain',
    'thread-1:membership:levels',
    '--issue',
    'JAVA-999',
    '--issue-id',
    'other-uuid',
    '--title',
    '冲突绑定',
    '--type',
    'feature'
  ]);
  assert.notStrictEqual(conflictingBind.status, 0, 'conflicting rebind should fail');

  const bindAfterFailure = run([
    'bind',
    '--chain',
    'thread-1:membership:benefits',
    '--issue',
    'JAVA-802',
    '--issue-id',
    'benefits-uuid',
    '--title',
    '会员权益',
    '--type',
    'feature',
    '--parent',
    'JAVA-800',
    '--requirement',
    'thread-1:membership'
  ]);
  assert.strictEqual(bindAfterFailure.status, 0, 'failed mutations must release the state lock');

  const prematureRequirementMark = run([
    'mark-requirement',
    '--requirement',
    'thread-1:membership',
    '--phase',
    'verified'
  ]);
  assert.notStrictEqual(prematureRequirementMark.status, 0, 'requirement cannot verify before every child verifies');

  const prematureManualMark = run([
    'mark-requirement',
    '--requirement',
    'thread-1:membership',
    '--phase',
    'waiting_manual'
  ]);
  assert.notStrictEqual(
    prematureManualMark.status,
    0,
    'requirement cannot wait for manual acceptance while child implementation is active'
  );

  const verifiedLevels = run(['mark', '--chain', 'thread-1:membership:levels', '--phase', 'verified']);
  assert.strictEqual(verifiedLevels.status, 0, verifiedLevels.stderr);
  const manualBenefits = run(['mark', '--chain', 'thread-1:membership:benefits', '--phase', 'waiting_manual']);
  assert.strictEqual(manualBenefits.status, 0, manualBenefits.stderr);

  const requirementManualMark = run([
    'mark-requirement',
    '--requirement',
    'thread-1:membership',
    '--phase',
    'waiting_manual'
  ]);
  assert.strictEqual(requirementManualMark.status, 0, requirementManualMark.stderr);

  const verifiedBenefits = run(['mark', '--chain', 'thread-1:membership:benefits', '--phase', 'verified']);
  assert.strictEqual(verifiedBenefits.status, 0, verifiedBenefits.stderr);

  const requirementMark = run([
    'mark-requirement',
    '--requirement',
    'thread-1:membership',
    '--phase',
    'verified'
  ]);
  assert.strictEqual(requirementMark.status, 0, requirementMark.stderr);

  const clearChain = run(['clear-chain', '--chain', 'thread-1:membership:levels']);
  assert.notStrictEqual(clearChain.status, 0, 'clear-chain must be unavailable because it can cause duplicate Issues');
} finally {
  fs.rmSync(repoRoot, { recursive: true, force: true });
}
