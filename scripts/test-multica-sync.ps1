param([string]$RepoRoot = (Split-Path -Parent $PSScriptRoot))

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

function Assert-True($Condition, [string]$Message) {
  if (-not $Condition) { throw $Message }
}

$testRoot = Join-Path $RepoRoot ('generated/multica-test-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $testRoot -Force | Out-Null
$codexHome = Join-Path $testRoot '.codex'
$wbHome = Join-Path $testRoot '.workbuddy'
$wbSkill = Join-Path $wbHome 'skills/multica-issue-flow'
New-Item -ItemType Directory -Path $codexHome, $wbSkill -Force | Out-Null
$configPath = Join-Path $testRoot 'setup.json'
$config = @{ clients = @{
  codex = @{ promptTarget = (Join-Path $codexHome 'AGENTS.md'); skillsTarget = (Join-Path $codexHome 'skills') }
  workbuddy = @{ userProfileTarget = (Join-Path $wbHome 'USER.md'); skillsTarget = (Join-Path $wbHome 'skills') }
} }
[IO.File]::WriteAllText($configPath, ($config | ConvertTo-Json -Depth 6), [Text.UTF8Encoding]::new($false))
$userText = '# Existing WorkBuddy profile' + [Environment]::NewLine + '保留用户偏好。'
[IO.File]::WriteAllText((Join-Path $wbHome 'USER.md'), $userText, [Text.UTF8Encoding]::new($false))
[IO.File]::WriteAllText((Join-Path $wbSkill '_user_meta.json'), '{"source":"userImport"}', [Text.UTF8Encoding]::new($false))
[IO.File]::WriteAllText((Join-Path $wbSkill 'SKILL.md'), "---`nname: multica-issue-flow`n---`n", [Text.UTF8Encoding]::new($false))
$otherSkill = Join-Path $wbHome 'skills/unrelated/SKILL.md'
New-Item -ItemType Directory -Path (Split-Path -Parent $otherSkill) -Force | Out-Null
[IO.File]::WriteAllText($otherSkill, 'Unrelated skill', [Text.UTF8Encoding]::new($false))

Assert-True (Test-Path -LiteralPath (Join-Path $RepoRoot 'shared/skills/multica-issue-flow/SKILL.md')) 'Multica skill must live in agent-config shared/skills for new machines.'
& (Join-Path $RepoRoot 'setup.ps1') -ConfigPath $configPath -Mode Copy
$generatedRules = [IO.File]::ReadAllText((Join-Path $codexHome 'AGENTS.md'))
Assert-True ($generatedRules.Contains('Multica Issue Flow')) 'Generated Codex prompt must include the Multica gate.'

# Seed the exact previous installer-owned override. Custom overrides must never be removed.
$overridePath = Join-Path $codexHome 'AGENTS.override.md'
$legacyText = '# 用户级覆盖规则：保留原全局规则并追加 Multica 流程' + [Environment]::NewLine + $generatedRules + [Environment]::NewLine + '## Multica Issue Flow — 实施任务默认流程'
[IO.File]::WriteAllText($overridePath, $legacyText, [Text.UTF8Encoding]::new($false))
$installer = Join-Path $RepoRoot 'scripts/sync-multica-flow.ps1'
& $installer -RepoRoot $RepoRoot -ConfigPath $configPath
& $installer -RepoRoot $RepoRoot -ConfigPath $configPath

foreach ($root in @((Join-Path $codexHome 'skills/multica-issue-flow'), $wbSkill)) {
  foreach ($file in @('SKILL.md', 'config.json', 'scripts/config.js', 'scripts/flow-state.js', 'scripts/preflight.js')) {
    Assert-True (Test-Path -LiteralPath (Join-Path $root $file)) "Missing installed file: $root/$file"
  }
  $defaults = Get-Content -LiteralPath (Join-Path $root 'config.json') -Raw | ConvertFrom-Json
  Assert-True (-not $defaults.PSObject.Properties['projectId']) 'Global skill must not embed a repository project ID.'
}
$profile = [IO.File]::ReadAllText((Join-Path $wbHome 'USER.md'))
Assert-True ($profile.Contains($userText)) 'WorkBuddy profile must preserve existing content.'
Assert-True (([regex]::Matches($profile, '<!-- agent-config:multica-flow:start -->')).Count -eq 1) 'Repeated sync must not duplicate WorkBuddy rules.'
Assert-True ($profile.Contains('简单任务')) 'WorkBuddy profile must require the flow for small implementation tasks.'
Assert-True ([IO.File]::ReadAllText((Join-Path $wbSkill '_user_meta.json')) -eq '{"source":"userImport"}') 'Preserve WorkBuddy import metadata.'
Assert-True ([IO.File]::ReadAllText($otherSkill) -eq 'Unrelated skill') 'Preserve unrelated WorkBuddy skills.'
Assert-True (-not (Test-Path -LiteralPath $overridePath)) 'Installer-owned old override must no longer shadow generated rules.'
Assert-True (@(Get-ChildItem -LiteralPath $codexHome -Filter 'AGENTS.override.md.agent-config-*.bak').Count -eq 1) 'Archive old override before removing it.'

[IO.File]::WriteAllText($overridePath, '# Custom user override', [Text.UTF8Encoding]::new($false))
& $installer -RepoRoot $RepoRoot -ConfigPath $configPath
Assert-True ([IO.File]::ReadAllText($overridePath) -eq '# Custom user override') 'Do not replace custom Codex overrides.'

# Legacy setup.json without WorkBuddy must leave that client alone, rather than write to a real profile during tests.
$config.clients.Remove('workbuddy')
[IO.File]::WriteAllText($configPath, ($config | ConvertTo-Json -Depth 6), [Text.UTF8Encoding]::new($false))
& $installer -RepoRoot $RepoRoot -ConfigPath $configPath
Assert-True ([IO.File]::ReadAllText((Join-Path $wbHome 'USER.md')) -eq $profile) 'Omitted WorkBuddy config must not alter the existing profile.'
'Multica cross-client sync tests passed.'
"Test output: $testRoot"
