<#
.SYNOPSIS
  Install or restore AI-Video-Production-Skill on Windows (Verified on Windows 11 + Node v24 + Git + Gyan.FFmpeg).
.DESCRIPTION
  1. Installs global Skill to %USERPROFILE%\.gemini\config\skills\ai-video-production
  2. Clones pinned upstream GTAI-1/vids-mcp and GTAI-1/flow-mcp into %USERPROFILE%\ai-video-tools (configurable via -ToolsDir)
  3. Applies maintained ZH/EN compatibility patch to vids-mcp
  4. Backs up %USERPROFILE%\.gemini\config\mcp_config.json and merges vids + flow without overwriting existing servers
  5. Never copies or backs up browser cookies/profiles; user signs in manually via isolated profile.
#>
param(
  [string]$ToolsDir = (Join-Path $env:USERPROFILE "ai-video-tools"),
  [switch]$SkipMcpClone
)
$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $PSScriptRoot
$SkillDst = Join-Path $env:USERPROFILE ".gemini\config\skills\ai-video-production"
$McpCfg = Join-Path $env:USERPROFILE ".gemini\config\mcp_config.json"

Write-Host "[1/4] Installing global Skill to $SkillDst ..."
New-Item -ItemType Directory -Force -Path $SkillDst, "$SkillDst\resources", "$SkillDst\scripts" | Out-Null
Copy-Item -Force "$RepoRoot\SKILL.md" "$SkillDst\SKILL.md"
Copy-Item -Force "$RepoRoot\resources\*" "$SkillDst\resources\"
Copy-Item -Force "$RepoRoot\scripts\assemble-and-qc.mjs" "$SkillDst\scripts\assemble-and-qc.mjs"
Copy-Item -Force "$RepoRoot\scripts\budget-estimator.mjs" "$SkillDst\scripts\budget-estimator.mjs"
Copy-Item -Force "$RepoRoot\scripts\validate-assets.mjs" "$SkillDst\scripts\validate-assets.mjs"
Copy-Item -Force "$RepoRoot\scripts\verify-environment.mjs" "$SkillDst\scripts\verify-environment.mjs"

if (-not $SkipMcpClone) {
  Write-Host "[2/4] Cloning pinned upstream MCP servers into $ToolsDir ..."
  New-Item -ItemType Directory -Force -Path $ToolsDir | Out-Null
  $vidsDir = Join-Path $ToolsDir "vids-mcp"
  $flowDir = Join-Path $ToolsDir "flow-mcp"

  if (-not (Test-Path $vidsDir)) {
    git -c http.sslBackend=openssl clone https://github.com/GTAI-1/vids-mcp.git $vidsDir
    git -C $vidsDir checkout a90da5c3578afc652c256b67a3bf98b5622d55c9
    $patch = Join-Path $RepoRoot "patches\vids-mcp\zh-en-locators.patch"
    if ((Test-Path $patch) -and ((Get-Item $patch).Length -gt 0)) {
      git -C $vidsDir apply $patch
    }
    Push-Location $vidsDir; npm ci; npm run build; Pop-Location
  }
  if (-not (Test-Path $flowDir)) {
    git -c http.sslBackend=openssl clone https://github.com/GTAI-1/flow-mcp.git $flowDir
    git -C $flowDir checkout d8bace39a2102fa171bcba3b36008f067ee4829b
    Push-Location $flowDir; npm ci; npm test; Pop-Location
  }

  Write-Host "[3/4] Backing up & merging $McpCfg (preserving existing servers) ..."
  New-Item -ItemType Directory -Force -Path (Split-Path -Parent $McpCfg) | Out-Null
  if (Test-Path $McpCfg) {
    $ts = Get-Date -Format "yyyyMMdd-HHmmss"
    Copy-Item -Force $McpCfg "$McpCfg.bak.$ts"
    $cfg = Get-Content $McpCfg -Raw | ConvertFrom-Json
  } else {
    $cfg = [pscustomobject]@{ mcpServers = [pscustomobject]@{} }
  }
  $cfg.mcpServers | Add-Member -Force -NotePropertyName "vids" -NotePropertyValue ([pscustomobject]@{ command = "node"; args = @((Join-Path $vidsDir "dist\index.js")) })
  $cfg.mcpServers | Add-Member -Force -NotePropertyName "flow" -NotePropertyValue ([pscustomobject]@{ command = "node"; args = @((Join-Path $flowDir "dist\index.js")) })
  $cfg | ConvertTo-Json -Depth 10 | Set-Content -Path $McpCfg -Encoding UTF8
}

Write-Host "[4/4] Running environment verification ..."
node "$RepoRoot\scripts\verify-environment.mjs"
Write-Host "Done! Sign in manually once via: cd $ToolsDir\flow-mcp && npm run login"
