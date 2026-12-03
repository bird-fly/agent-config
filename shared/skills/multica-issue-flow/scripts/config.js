'use strict';

const fs = require('fs');
const path = require('path');

const PROJECT_CONFIG_RELATIVE_PATH = '.codex/multica-issue-flow.json';

function loadConfig(repoRoot, skillRoot = path.resolve(__dirname, '..')) {
  const defaultsPath = path.resolve(skillRoot, 'config.json');
  const examplePath = path.resolve(skillRoot, 'project-config.example.json');
  const projectConfigPath = path.resolve(repoRoot, PROJECT_CONFIG_RELATIVE_PATH);

  if (!fs.existsSync(projectConfigPath)) {
    throw new Error(
      `Missing project config: ${projectConfigPath}. Copy ${examplePath} to that path and set projectId.`
    );
  }

  const defaults = JSON.parse(fs.readFileSync(defaultsPath, 'utf8'));
  const projectConfig = JSON.parse(fs.readFileSync(projectConfigPath, 'utf8'));
  if (!projectConfig.projectId || String(projectConfig.projectId).trim() === '') {
    throw new Error(`Project config is missing projectId: ${projectConfigPath}`);
  }

  return {
    ...defaults,
    ...projectConfig,
    typePrefixes: {
      ...(defaults.typePrefixes || {}),
      ...(projectConfig.typePrefixes || {})
    }
  };
}

module.exports = { loadConfig };
