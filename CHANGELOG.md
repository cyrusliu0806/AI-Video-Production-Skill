# Changelog

## [1.1.0] - 2026-12-25
### Added / Updated
- Empirical Google Vids `Omni 1080p` quota config: live remaining seconds label (`uiShowsRemainingSeconds: true`) and default `x3` variant multiplier (`aiVideoDefaultVariants1080p: 3`) observed on both text-to-video `Create` and reference-image `Animate` jobs (override to `variants: 1` when explicitly changed in UI).
- `scripts/budget-estimator.mjs` now outputs `vidsSecSingleTake`, variant-adjusted `vidsSecBase`, `vidsHighVariantShots`, and warns when `>=3x` variant multiplier applies.
- Added mandatory **Google Vids Audio Insertion Anchor Check** (expand scenes first, click Scene 1, confirm `00:00.0` playhead before inserting, run `silencedetect` + `0` subtitle-stream check + full-track ear audit).
- Added **Subtitle Sync Regression Specification** (isolated per-act TTS exports, waveform-anchored cues, zero-overlap/gap assertions, and mandatory human full-length watch-through before release sign-off).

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
