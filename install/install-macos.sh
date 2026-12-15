#!/usr/bin/env bash
# Install or restore AI-Video-Production-Skill on macOS.
# STATUS: Pending live verification on macOS hardware (verified on Windows; POSIX syntax checked).
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TOOLS_DIR="${AI_VIDEO_TOOLS_DIR:-$HOME/ai-video-tools}"
SKILL_DST="$HOME/.gemini/config/skills/ai-video-production"
MCP_CFG="$HOME/.gemini/config/mcp_config.json"

echo "[1/4] Installing global Skill to $SKILL_DST ..."
mkdir -p "$SKILL_DST/resources" "$SKILL_DST/scripts"
cp "$REPO_ROOT/SKILL.md" "$SKILL_DST/SKILL.md"
cp "$REPO_ROOT"/resources/* "$SKILL_DST/resources/"
cp "$REPO_ROOT"/scripts/*.mjs "$SKILL_DST/scripts/"

echo "[2/4] Cloning pinned upstream MCP servers into $TOOLS_DIR ..."
mkdir -p "$TOOLS_DIR"
if [ ! -d "$TOOLS_DIR/vids-mcp" ]; then
  git clone https://github.com/GTAI-1/vids-mcp.git "$TOOLS_DIR/vids-mcp"
  git -C "$TOOLS_DIR/vids-mcp" checkout a90da5c3578afc652c256b67a3bf98b5622d55c9
  [ -s "$REPO_ROOT/patches/vids-mcp/zh-en-locators.patch" ] && git -C "$TOOLS_DIR/vids-mcp" apply "$REPO_ROOT/patches/vids-mcp/zh-en-locators.patch"
  (cd "$TOOLS_DIR/vids-mcp" && npm ci && npm run build)
fi
if [ ! -d "$TOOLS_DIR/flow-mcp" ]; then
  git clone https://github.com/GTAI-1/flow-mcp.git "$TOOLS_DIR/flow-mcp"
  git -C "$TOOLS_DIR/flow-mcp" checkout d8bace39a2102fa171bcba3b36008f067ee4829b
  (cd "$TOOLS_DIR/flow-mcp" && npm ci && npm test)
fi

echo "[3/4] Backing up & merging $MCP_CFG ..."
mkdir -p "$(dirname "$MCP_CFG")"
if [ -f "$MCP_CFG" ]; then
  cp "$MCP_CFG" "$MCP_CFG.bak.$(date +%Y%m%d-%H%M%S)"
fi
node -e '
const fs = require("fs");
const p = process.argv[1], tools = process.argv[2];
const cfg = fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, "utf8")) : { mcpServers: {} };
cfg.mcpServers = cfg.mcpServers || {};
cfg.mcpServers.vids = { command: "node", args: [`${tools}/vids-mcp/dist/index.js`] };
cfg.mcpServers.flow = { command: "node", args: [`${tools}/flow-mcp/dist/index.js`] };
fs.writeFileSync(p, JSON.stringify(cfg, null, 2) + "\n");
' "$MCP_CFG" "$TOOLS_DIR"

echo "[4/4] Verifying environment ..."
node "$REPO_ROOT/scripts/verify-environment.mjs"
echo "Done! Sign in manually once via: cd $TOOLS_DIR/flow-mcp && npm run login"
