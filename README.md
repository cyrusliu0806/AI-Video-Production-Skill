# AI Video Production Skill (`v1.0.0`)

[简体中文](./README.zh-CN.md) | **English**

A portable, version-controlled autonomous AI video production workflow Skill for **Antigravity** and Skill-compatible coding agents. Built and production-validated on a full 180-second, 26-shot cinematic short film (*Morning Debt · The Sixth Letter*).

## Key Capabilities

- **8 Production Modes**: `Cinematic Film`, `Game Trailer`, `Gameplay Showcase`, `Product Promotion`, `Scientific Research Video`, `Educational Video`, `Social Media Content`, `Original AIGC Film`.
- **Flexible Durations & Multi-Act Presets**: Arbitrary target durations with structured multi-act storyboards for **60s**, **180s (3 min)**, and **300s (5 min)** across `16:9`, `9:16`, and `1:1`.
- **`Vids First` Resource Scheduling**: Prioritizes Google Vids Pro subscription quota (Omni video generation, unlimited Gemini TTS voiceover, Lyria 3.5 original music) and reserves Google Flow credits for complex camera moves, strict multi-shot character consistency, and VFX hero shots.
- **Permanent Broadcast Audio Standard**:
  - Music base volume **`100%`** (never statically crushed to 20–25%).
  - Smooth dynamic Sidechain Ducking during speech (reference target `~65%` / `-3.7 dB`, recovering to `100%` during silent passages).
  - Target integrated loudness **`-16` to `-14 LUFS`** and **True Peak `<= -1.0 dBTP`**.
  - Independent voiceover, music, ambience, and SFX stems.
- **Portable Deterministic Post-Production (`scripts/assemble-and-qc.mjs`)**:
  - Zero hardcoded machine paths; all assets resolved relative to `--manifest`.
  - SHA-256 content + parameter hash caching for checkpoint/resume and single-shot regeneration.
  - Built-in FFprobe, EBU R128 LUFS/True Peak, dynamic ducking curve, and black/freeze-frame QC.

## Platform Verification Matrix

| Platform | Status |
| :--- | :--- |
| **Windows 11** (`Node >= 20`, `Git`, `FFmpeg 9.1`) | ✅ **Verified end-to-end** (MCP + `/browser` + 180s master + automated tests) |
| **Linux (Ubuntu CI)** (`Node 22`, `FFmpeg`) | ✅ Automated CI tests (`assemble-and-qc`, budget, validation); desktop MCP pending live verification |
| **macOS** | ⏳ Installer provided (`install/install-macos.sh`), pending live verification on macOS hardware |

## Quick Start (Windows)

```powershell
# 1. Clone this repository
git clone https://github.com/cyrusliu0806/AI-Video-Production-Skill.git
cd AI-Video-Production-Skill

# 2. Run zero-credit automated tests & privacy hygiene scan
npm test
npm run verify-env

# 3. Install global Skill + pinned MCP servers (backs up existing mcp_config.json)
powershell -ExecutionPolicy Bypass -File .\install\install-windows.ps1
```

## Storage Separation Rule
- **GitHub**: Skill, scripts, templates, patches, sanitized case studies, tests, CI.
- **Google Drive / External Storage**: Final `.mp4` masters, raw video clips, `.wav` stems.
- **Never Backed Up / Committed**: Google login credentials, browser cookies, Chrome profiles, API keys, OAuth/MCP tokens. See [SECURITY.md](./SECURITY.md).
