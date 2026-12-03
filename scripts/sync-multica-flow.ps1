param(
  [Parameter(Mandatory = $true)][string]$RepoRoot,
  [string]$ConfigPath
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$RepoRoot = [IO.Path]::GetFullPath($RepoRoot)
if (-not $ConfigPath) {
  $ConfigPath = Join-Path $RepoRoot 'setup.json'
  if (-not (Test-Path -LiteralPath $ConfigPath)) { $ConfigPath = Join-Path $RepoRoot 'setup.example.json' }
}
$config = Get-Content -LiteralPath $ConfigPath -Raw | ConvertFrom-Json
$source = Join-Path $RepoRoot 'shared/skills/multica-issue-flow'
if (-not (Test-Path -LiteralPath (Join-Path $source 'SKILL.md'))) { throw "Missing shared skill: $source" }

function Get-Property($Object, [string]$Name) {
  if ($null -ne $Object) {
    $property = $Object.PSObject.Properties[$Name]
    if ($property) { return $property.Value }
  }
  return $null
}
function Expand-Path([string]$Path) {
  return [IO.Path]::GetFullPath([Environment]::ExpandEnvironmentVariables($Path))
}
function Write-Utf8([string]$Path, [string]$Content) {
  New-Item -ItemType Directory -Path (Split-Path -Parent $Path) -Force | Out-Null
  [IO.File]::WriteAllText($Path, $Content, [Text.UTF8Encoding]::new($false))
}

foreach ($client in @('codex','workbuddy')) {
  $clientConfig = Get-Property $config.clients $client
  $targetValue = Get-Property $clientConfig 'skillsTarget'
  if (-not $targetValue) { continue }
  $skillsRoot = Expand-Path $targetValue
  $destination = Join-Path $skillsRoot 'multica-issue-flow'
  if ([IO.Path]::GetFullPath($destination) -eq [IO.Path]::GetFullPath($source)) { throw 'Skill source and destination must differ.' }
  if (Test-Path -LiteralPath $destination) {
    $item = Get-Item -LiteralPath $destination
    if ($item.LinkType) { throw "Use Copy mode for Multica skill before running this sync: $destination" }
    $skillFile = Join-Path $destination 'SKILL.md'
    if (-not (Test-Path -LiteralPath $skillFile) -or -not ([IO.File]::ReadAllText($skillFile) -match '(?m)^name: multica-issue-flow\s*$')) {
      throw "Refusing to overwrite unmanaged skill: $destination"
    }
  }
  New-Item -ItemType Directory -Path $destination -Force | Out-Null
  # Merge only this managed skill; preserve import metadata and all other skills.
  foreach ($entry in (Get-ChildItem -LiteralPath $source -Force)) {
    Copy-Item -LiteralPath $entry.FullName -Destination $destination -Recurse -Force
  }
  Write-Host "Synced $client Multica skill: $destination"
}

$wbConfig = Get-Property $config.clients 'workbuddy'
$profileValue = Get-Property $wbConfig 'userProfileTarget'
if ($profileValue) {
  $profilePath = Expand-Path $profileValue
  $profile = ''
  if (Test-Path -LiteralPath $profilePath) { $profile = [IO.File]::ReadAllText($profilePath) }
  $startMarker = '<!-- agent-config:multica-flow:start -->'
  $endMarker = '<!-- agent-config:multica-flow:end -->'
  $startCount = [regex]::Matches($profile, [regex]::Escape($startMarker)).Count
  $endCount = [regex]::Matches($profile, [regex]::Escape($endMarker)).Count
  if ($startCount -ne $endCount -or $startCount -gt 1) { throw "Invalid managed block in $profilePath" }
  $rules = [IO.File]::ReadAllText((Join-Path $RepoRoot 'clients/workbuddy/rules/workbuddy.md'))
  $block = $startMarker + [Environment]::NewLine + $rules.Trim() + [Environment]::NewLine + $endMarker
  if ($startCount -eq 1) {
    $pattern = '(?s)' + [regex]::Escape($startMarker) + '.*?' + [regex]::Escape($endMarker)
    $updated = [regex]::Replace($profile, $pattern, [Text.RegularExpressions.MatchEvaluator]{ param($match) $block })
  } else {
    $updated = $profile.TrimEnd() + [Environment]::NewLine + [Environment]::NewLine + $block + [Environment]::NewLine
  }
  if ($updated -ne $profile) {
    if (Test-Path -LiteralPath $profilePath) {
      Copy-Item -LiteralPath $profilePath -Destination ($profilePath + '.agent-config-' + [guid]::NewGuid().ToString('N') + '.bak')
    }
    Write-Utf8 $profilePath $updated
  }
  Write-Host "Updated WorkBuddy managed preferences: $profilePath"
}

# Retire only the exact temporary override created during the earlier local installation.
$codexConfig = Get-Property $config.clients 'codex'
$promptValue = Get-Property $codexConfig 'promptTarget'
if ($promptValue) {
  $promptPath = Expand-Path $promptValue
  $overridePath = Join-Path (Split-Path -Parent $promptPath) 'AGENTS.override.md'
  if ((Test-Path -LiteralPath $promptPath) -and (Test-Path -LiteralPath $overridePath)) {
    $generated = [IO.File]::ReadAllText($promptPath)
    $old = [IO.File]::ReadAllText($overridePath)
    $legacyHeader = '# 用户级覆盖规则：保留原全局规则并追加 Multica 流程'
    if ($old.StartsWith($legacyHeader) -and $old.Contains('## Multica Issue Flow — 实施任务默认流程') -and $generated.Contains('# Multica Issue Flow — 实施任务默认流程')) {
      $archive = $overridePath + '.agent-config-' + [guid]::NewGuid().ToString('N') + '.bak'
      # Explicit paths only: retain a recoverable snapshot and stop shadowing AGENTS.md.
      Move-Item -LiteralPath $overridePath -Destination $archive
      Write-Host "Archived installer-owned Codex override: $archive"
    } else {
      Write-Warning "Custom Codex override preserved; it may shadow generated rules: $overridePath"
    }
  }
}
