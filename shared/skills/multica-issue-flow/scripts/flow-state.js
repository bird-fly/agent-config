'use strict';

const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');
const { loadConfig } = require('./config');

const SCHEMA_VERSION = 2;
const ALLOWED_PHASES = new Set(['active', 'verified', 'waiting_manual', 'blocked']);
const ALLOWED_TYPES = new Set(['bug', 'optimization', 'feature']);
const PARENT_MODES = new Set(['issue', 'none']);
const PARENT_SCOPES = new Set(['chain', 'thread']);
const UMBRELLA_MODES = new Set(['create', 'none']);
const LOCK_TIMEOUT_MS = 5000;
const STALE_LOCK_MS = 30000;

function parseArgs(argv) {
  const args = { _: [] };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (!token.startsWith('--')) {
      args._.push(token);
      continue;
    }

    const key = token.slice(2);
    const value = argv[index + 1];
    if (!value || value.startsWith('--')) {
      args[key] = true;
      continue;
    }
    args[key] = value;
    index += 1;
  }
  return args;
}

function fail(message) {
  const error = new Error(message);
  error.isCliError = true;
  throw error;
}

function requireArg(args, name) {
  const value = args[name];
  if (!value || value === true) fail(`Missing required argument: --${name}`);
  return String(value).trim();
}

function optionalArg(args, name) {
  const value = args[name];
  return value && value !== true ? String(value).trim() : null;
}

function requireChoice(value, allowed, name) {
  if (!allowed.has(value)) fail(`Invalid ${name}: ${value}`);
  return value;
}

function initialState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    revision: 0,
    threadParents: {},
    chainParents: {},
    requirements: {},
    chains: {}
  };
}

function normalizeState(raw, statePath) {
  if (!raw || !raw.chains || typeof raw.chains !== 'object') {
    fail(`Unsupported or invalid state file: ${statePath}`);
  }

  if (raw.schemaVersion === 1) {
    return {
      ...initialState(),
      chains: raw.chains
    };
  }

  if (raw.schemaVersion !== SCHEMA_VERSION) {
    fail(`Unsupported or invalid state file: ${statePath}`);
  }

  return {
    ...initialState(),
    ...raw,
    threadParents: raw.threadParents || {},
    chainParents: raw.chainParents || {},
    requirements: raw.requirements || {},
    chains: raw.chains
  };
}

function loadState(statePath) {
  if (!fs.existsSync(statePath)) return initialState();
  return normalizeState(JSON.parse(fs.readFileSync(statePath, 'utf8')), statePath);
}

function saveState(statePath, state) {
  fs.mkdirSync(path.dirname(statePath), { recursive: true });
  const tempPath = `${statePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tempPath, `${JSON.stringify(state, null, 2)}\n`, 'utf8');
  fs.renameSync(tempPath, statePath);
}

function sleep(milliseconds) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, milliseconds);
}

function acquireLock(statePath) {
  fs.mkdirSync(path.dirname(statePath), { recursive: true });
  const lockPath = `${statePath}.lock`;
  const startedAt = Date.now();

  while (Date.now() - startedAt < LOCK_TIMEOUT_MS) {
    try {
      const descriptor = fs.openSync(lockPath, 'wx');
      const ownerToken = `${process.pid}:${randomUUID()}`;
      fs.writeFileSync(descriptor, `${ownerToken}\n${new Date().toISOString()}\n`, 'utf8');
      return () => {
        fs.closeSync(descriptor);
        try {
          const currentOwner = fs.readFileSync(lockPath, 'utf8').split(/\r?\n/, 1)[0];
          if (currentOwner === ownerToken) fs.rmSync(lockPath, { force: true });
        } catch (error) {
          if (error.code !== 'ENOENT') throw error;
        }
      };
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      try {
        const age = Date.now() - fs.statSync(lockPath).mtimeMs;
        if (age > STALE_LOCK_MS) {
          fs.rmSync(lockPath, { force: true });
          continue;
        }
      } catch (statError) {
        if (statError.code !== 'ENOENT') throw statError;
      }
      sleep(25);
    }
  }

  fail(`Timed out waiting for state lock: ${lockPath}`);
}

function mutateState(statePath, mutation) {
  const release = acquireLock(statePath);
  try {
    const state = loadState(statePath);
    const result = mutation(state);
    state.schemaVersion = SCHEMA_VERSION;
    state.revision = Number(state.revision || 0) + 1;
    saveState(statePath, state);
    return result;
  } finally {
    release();
  }
}

function output(value) {
  process.stdout.write(`${JSON.stringify(value, null, 2)}\n`);
}

function parentFromArgs(args) {
  const parentRef = optionalArg(args, 'parent');
  const noParent = args['no-parent'] === true;
  if ((parentRef && noParent) || (!parentRef && !noParent)) {
    fail('Choose exactly one of --parent <issue-ref> or --no-parent');
  }
  return parentRef ? { mode: 'issue', issueRef: parentRef } : { mode: 'none' };
}

function compactParent(parent, source) {
  if (!parent) return null;
  return parent.mode === 'issue'
    ? { mode: 'issue', issueRef: parent.issueRef, source }
    : { mode: 'none', source };
}

function resolveParent(state, threadId, chainId) {
  if (state.chainParents[chainId]) return compactParent(state.chainParents[chainId], 'chain');
  if (threadId && state.threadParents[threadId]) return compactParent(state.threadParents[threadId], 'thread');
  return null;
}

function usage() {
  return [
    'Usage: flow-state.js <command> [options]',
    '',
    'Read:',
    '  show --repo <root>',
    '  resolve --repo <root> --chain <id> [--thread <id>] [--requirement <id>]',
    '',
    'Write:',
    '  confirm-parent --repo <root> --thread <id> --chain <id> (--parent <ref>|--no-parent) [--scope chain|thread]',
    '  init-requirement --repo <root> --requirement <id> --thread <id> --title <text> --parent-mode issue|none [--external-parent <ref>] --umbrella-mode create|none --children <chain-id,...>',
    '  set-umbrella --repo <root> --requirement <id> --issue <key> --issue-id <uuid>',
    '  bind --repo <root> --chain <id> --issue <key> --issue-id <uuid> --title <text> --type <type> [--parent <ref>] [--requirement <id>]',
    '  mark --repo <root> --chain <id> --phase <phase>',
    '  mark-requirement --repo <root> --requirement <id> --phase <phase>'
  ].join('\n');
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const command = args._[0];
  if (!command || command === 'help' || args.help === true) {
    process.stdout.write(`${usage()}\n`);
    return;
  }

  const repoRoot = path.resolve(args.repo && args.repo !== true ? args.repo : process.cwd());
  const config = loadConfig(repoRoot);
  const statePath = path.resolve(repoRoot, config.stateFile);
  const now = new Date().toISOString();

  if (command === 'show') {
    output({ repoRoot, statePath, config, state: loadState(statePath) });
    return;
  }

  if (command === 'resolve') {
    const chainId = requireArg(args, 'chain');
    const threadId = optionalArg(args, 'thread');
    const requirementId = optionalArg(args, 'requirement');
    const state = loadState(statePath);
    output({
      chainId,
      chain: state.chains[chainId] || null,
      parent: resolveParent(state, threadId, chainId),
      requirement: requirementId ? state.requirements[requirementId] || null : undefined
    });
    return;
  }

  if (command === 'confirm-parent') {
    const threadId = requireArg(args, 'thread');
    const chainId = requireArg(args, 'chain');
    const scope = requireChoice(optionalArg(args, 'scope') || 'chain', PARENT_SCOPES, 'scope');
    const parent = parentFromArgs(args);
    const result = mutateState(statePath, (state) => {
      const target = scope === 'thread' ? state.threadParents : state.chainParents;
      const key = scope === 'thread' ? threadId : chainId;
      target[key] = { ...parent, confirmedAt: now };
      return compactParent(target[key], scope);
    });
    output({ parent: result });
    return;
  }

  if (command === 'init-requirement') {
    const requirementId = requireArg(args, 'requirement');
    const threadId = requireArg(args, 'thread');
    const title = requireArg(args, 'title');
    const parentMode = requireChoice(requireArg(args, 'parent-mode'), PARENT_MODES, 'parent mode');
    const umbrellaMode = requireChoice(requireArg(args, 'umbrella-mode'), UMBRELLA_MODES, 'umbrella mode');
    const externalParentRef = optionalArg(args, 'external-parent');
    const childChains = requireArg(args, 'children')
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean);
    if (parentMode === 'issue' && !externalParentRef) fail('Missing required argument: --external-parent');
    if (parentMode === 'none' && externalParentRef) fail('--external-parent requires --parent-mode issue');
    if (childChains.length < 2 || new Set(childChains).size !== childChains.length) {
      fail('--children requires at least two unique chain IDs');
    }

    const requirement = mutateState(statePath, (state) => {
      const existing = state.requirements[requirementId];
      if (existing) {
        if (
          existing.threadId !== threadId ||
          existing.title !== title ||
          existing.externalParentRef !== externalParentRef ||
          existing.umbrellaMode !== umbrellaMode ||
          JSON.stringify(existing.childChains) !== JSON.stringify(childChains)
        ) {
          fail(`Requirement ${requirementId} already exists with different metadata`);
        }
        return existing;
      }

      state.requirements[requirementId] = {
        threadId,
        title,
        externalParentRef,
        umbrellaMode,
        umbrellaRef: null,
        umbrellaId: null,
        childChains,
        boundChildChains: [],
        phase: 'active',
        createdAt: now,
        updatedAt: now
      };
      return state.requirements[requirementId];
    });
    output({ requirementId, requirement });
    return;
  }

  if (command === 'set-umbrella') {
    const requirementId = requireArg(args, 'requirement');
    const issueRef = requireArg(args, 'issue');
    const issueId = requireArg(args, 'issue-id');
    const requirement = mutateState(statePath, (state) => {
      const item = state.requirements[requirementId];
      if (!item) fail(`Unknown requirement: ${requirementId}`);
      if (item.umbrellaMode !== 'create') fail(`Requirement ${requirementId} does not use an umbrella Issue`);
      if (item.umbrellaRef && item.umbrellaRef !== issueRef) {
        fail(`Requirement ${requirementId} is already bound to umbrella ${item.umbrellaRef}`);
      }
      if (item.umbrellaId && item.umbrellaId !== issueId) {
        fail(`Requirement ${requirementId} is already bound to a different umbrella UUID`);
      }
      item.umbrellaRef = issueRef;
      item.umbrellaId = issueId;
      item.updatedAt = now;
      return item;
    });
    output({ requirementId, requirement });
    return;
  }

  if (command === 'bind') {
    const chainId = requireArg(args, 'chain');
    const issueRef = requireArg(args, 'issue');
    const issueId = requireArg(args, 'issue-id');
    const title = requireArg(args, 'title');
    const type = requireChoice(requireArg(args, 'type'), ALLOWED_TYPES, 'type');
    const parentRef = optionalArg(args, 'parent');
    const requirementId = optionalArg(args, 'requirement');

    const chain = mutateState(statePath, (state) => {
      const existing = state.chains[chainId];
      if (existing && existing.issueRef !== issueRef) {
        fail(`Chain ${chainId} is already bound to ${existing.issueRef}`);
      }

      if (existing) {
        const immutableFields = {
          issueId,
          title,
          type,
          parentRef: parentRef || null
        };
        for (const [field, value] of Object.entries(immutableFields)) {
          if ((existing[field] || null) !== value) {
            fail(`Chain ${chainId} is already bound with different ${field}`);
          }
        }
        if (existing.requirementId && requirementId && existing.requirementId !== requirementId) {
          fail(`Chain ${chainId} already belongs to requirement ${existing.requirementId}`);
        }
      }

      if (!existing) {
        state.chains[chainId] = {
          issueRef,
          issueId,
          title,
          type,
          parentRef,
          requirementId,
          phase: 'active',
          createdAt: now,
          updatedAt: now
        };
      }

      if (requirementId) {
        const requirement = state.requirements[requirementId];
        if (!requirement) fail(`Unknown requirement: ${requirementId}`);
        if (!requirement.childChains.includes(chainId)) {
          fail(`Chain ${chainId} is not planned for requirement ${requirementId}`);
        }
        const expectedParent =
          requirement.umbrellaMode === 'create' ? requirement.umbrellaRef : requirement.externalParentRef;
        if (requirement.umbrellaMode === 'create' && !expectedParent) {
          fail(`Requirement ${requirementId} has no bound umbrella Issue`);
        }
        if ((parentRef || null) !== (expectedParent || null)) {
          fail(`Chain ${chainId} must use parent ${expectedParent || 'none'}`);
        }
        if (!state.chains[chainId].requirementId) {
          state.chains[chainId].requirementId = requirementId;
          state.chains[chainId].updatedAt = now;
        }
        if (!requirement.boundChildChains.includes(chainId)) requirement.boundChildChains.push(chainId);
        requirement.updatedAt = now;
      }
      return state.chains[chainId];
    });
    output({ chainId, chain });
    return;
  }

  if (command === 'mark') {
    const chainId = requireArg(args, 'chain');
    const phase = requireChoice(requireArg(args, 'phase'), ALLOWED_PHASES, 'phase');
    const chain = mutateState(statePath, (state) => {
      if (!state.chains[chainId]) fail(`Unknown chain: ${chainId}`);
      state.chains[chainId].phase = phase;
      state.chains[chainId].updatedAt = now;
      return state.chains[chainId];
    });
    output({ chainId, chain });
    return;
  }

  if (command === 'mark-requirement') {
    const requirementId = requireArg(args, 'requirement');
    const phase = requireChoice(requireArg(args, 'phase'), ALLOWED_PHASES, 'phase');
    const requirement = mutateState(statePath, (state) => {
      const item = state.requirements[requirementId];
      if (!item) fail(`Unknown requirement: ${requirementId}`);
      const allBound = item.childChains.every((chainId) => item.boundChildChains.includes(chainId));
      if (phase === 'verified') {
        const allVerified = item.childChains.every(
          (chainId) => state.chains[chainId] && state.chains[chainId].phase === 'verified'
        );
        if (!allBound || !allVerified) {
          fail(`Requirement ${requirementId} cannot be verified before every child chain is verified`);
        }
      }
      if (phase === 'waiting_manual') {
        const childPhases = item.childChains.map((chainId) => state.chains[chainId] && state.chains[chainId].phase);
        const readyForManual =
          allBound &&
          childPhases.every((childPhase) => childPhase === 'verified' || childPhase === 'waiting_manual') &&
          childPhases.includes('waiting_manual');
        if (!readyForManual) {
          fail(`Requirement ${requirementId} cannot wait for manual acceptance before every child is ready`);
        }
      }
      state.requirements[requirementId].phase = phase;
      state.requirements[requirementId].updatedAt = now;
      return state.requirements[requirementId];
    });
    output({ requirementId, requirement });
    return;
  }

  fail(`Unknown command: ${command}`);
}

try {
  main();
} catch (error) {
  process.stderr.write(`${error.isCliError ? error.message : error.stack || error.message}\n`);
  process.exitCode = 1;
}
