'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const skill = fs.readFileSync(path.resolve(__dirname, '..', 'SKILL.md'), 'utf8');
const approximateTokens = Math.ceil(skill.length / 4);

assert(approximateTokens <= 1000, `SKILL.md should stay within 1000 approximate tokens, got ${approximateTokens}`);

for (const contract of [
  'the user must name the external parent or choose none',
  'Split by vertical value, not technical layers',
  'Default to one umbrella Issue plus one child per slice',
  'If the user explicitly rejects an umbrella',
  'A response-lost create is unknown',
  'Start editing only after every required Issue is bound',
  'Never auto-change remote status'
]) {
  assert(skill.includes(contract), `Missing skill contract: ${contract}`);
}

for (const contract of [
  'WorkBuddy',
  '~/.agents/skills/multica-issue-flow',
  '.codex/multica-issue-flow.json'
]) {
  assert(skill.toLowerCase().includes(contract.toLowerCase()), `Missing cross-client contract: ${contract}`);
}

assert(!skill.includes('multica user profile get --output json'), 'SKILL.md must use compact preflight instead of full profile JSON');
assert(!skill.includes('multica issue get <issue-ref> --output json'), 'SKILL.md must use compact preflight instead of full Issue JSON');
