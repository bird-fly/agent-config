'use strict';

const path = require('path');
const { spawnSync } = require('child_process');
const { loadConfig: loadProjectConfig } = require('./config');

function parseArgs(argv) {
  const args = {};
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (!token.startsWith('--')) continue;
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

function requireField(value, field, source) {
  if (value === undefined || value === null || String(value).trim() === '') {
    throw new Error(`${source} is missing ${field}`);
  }
  return value;
}

function compactProfile(profile) {
  return {
    id: requireField(profile.id, 'id', 'User profile'),
    name: profile.name
  };
}

function compactIssue(issue) {
  return {
    id: requireField(issue.id, 'id', 'Parent Issue'),
    identifier: requireField(issue.identifier, 'identifier', 'Parent Issue'),
    title: requireField(issue.title, 'title', 'Parent Issue'),
    projectId: requireField(issue.project_id, 'project_id', 'Parent Issue')
  };
}

function runMultica(args) {
  const binary = process.env.MULTICA_BIN || 'multica';
  const result = spawnSync(binary, args, {
    encoding: 'utf8',
    windowsHide: true
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error((result.stderr || result.stdout || `multica exited with ${result.status}`).trim());
  }
  return result.stdout.trim();
}

function parseJson(value, source) {
  try {
    return JSON.parse(value);
  } catch (error) {
    throw new Error(`Invalid JSON from ${source}: ${error.message}`);
  }
}

function loadConfig(repoRoot = process.cwd()) {
  return loadProjectConfig(repoRoot);
}

function preflight(parentRef, repoRoot = process.cwd()) {
  const config = loadConfig(repoRoot);
  runMultica(['auth', 'status']);
  const profile = parseJson(runMultica(['user', 'profile', 'get', '--output', 'json']), 'user profile');
  const result = {
    authenticated: true,
    projectId: config.projectId,
    member: compactProfile(profile),
    parent: null
  };

  if (parentRef) {
    const parent = parseJson(runMultica(['issue', 'get', parentRef, '--output', 'json']), 'parent Issue');
    result.parent = compactIssue(parent);
  }
  return result;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help === true) {
    process.stdout.write('Usage: preflight.js [--repo <root>] [--parent <issue-ref>]\n');
    return;
  }

  try {
    const repoRoot = path.resolve(args.repo && args.repo !== true ? args.repo : process.cwd());
    process.stdout.write(`${JSON.stringify(preflight(args.parent || null, repoRoot))}\n`);
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  }
}

module.exports = {
  compactIssue,
  compactProfile,
  loadConfig,
  preflight
};

if (require.main === module) main();
