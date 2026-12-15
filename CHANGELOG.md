# Changelog

## [1.0.0] - 2026-12-15
### Added
- Standalone portable repository structure for `AI-Video-Production-Skill`.
- Universal `SKILL.md` supporting 8 production modes, 60s/180s/300s multi-act presets, and `Vids First` resource scheduling.
- `scripts/assemble-and-qc.mjs` (v3): relative-path portability, SHA-256 content + parameter hash caching, permanent 100% base music + smooth sidechain ducking (`~65%` / `-3.7 dB` reference), peak limiter (`<= -1.0 dBTP`), and built-in EBU R128 LUFS / True Peak / dynamic ducking envelope QC.
- `scripts/budget-estimator.mjs` backed by configurable `resources/quota-pricing.config.json`.
- `scripts/validate-assets.mjs` for project config validation, competition platform provenance isolation, and repository secret/PII hygiene scanning.
- `scripts/verify-environment.mjs` cross-platform environment checker.
- Pinned upstream MCP references & maintained ZH/EN locator patch (`patches/vids-mcp/zh-en-locators.patch`).
- Cross-platform installers (`install/install-windows.ps1`, `install-macos.sh`, `install-linux.sh`) with automatic `mcp_config.json` backup and non-destructive merge.
- Sanitized case study (`examples/morning-debt-180s/`), zero-credit automated test suite (`tests/pipeline.test.mjs`), and GitHub Actions CI (`.github/workflows/ci.yml`).
