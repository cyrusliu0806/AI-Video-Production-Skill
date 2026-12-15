#!/usr/bin/env bash
# Install or restore AI-Video-Production-Skill on Linux.
# STATUS: Pending live verification on Linux desktop environment (verified on Windows; POSIX syntax checked).
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
exec bash "$SCRIPT_DIR/install-macos.sh" "$@"
