---
name: ai-video-production
description: >-
  Portable universal AI video and cinematic film production system supporting
  arbitrary durations (with 60s, 180s, and 300s multi-act presets) and 8
  production modes (Cinematic Film, Game Trailer, Gameplay Showcase, Product
  Promotion, Scientific Research Video, Educational Video, Social Media
  Content, Original AIGC Film). Uses Vids First scheduling (Google Vids Pro
  quota + Google Flow hero shots), built-in browser fallback, portable FFmpeg /
  FFprobe assembly with SHA-256 hash caching, 100% base music + smooth
  sidechain ducking, and broadcast-grade EBU R128 audio QC.
---

# AI Video Production Skill (`v1.1.0`)

A portable, reproducible, multi-platform AI video production workflow for
Antigravity and Skill-compatible coding agents.

## 1. Supported Production Modes, Durations & Aspect Ratios

- **Modes**: `Cinematic Film`, `Game Trailer`, `Gameplay Showcase`, `Product Promotion`, `Scientific Research Video`, `Educational Video`, `Social Media Content`, `Original AIGC Film`.
- **Durations**: Arbitrary target duration with structured multi-act pacing presets for **60s**, **180s (3 min)**, and **300s (5 min)** ([storyboard-presets.md](./resources/storyboard-presets.md)). Long-form films (`>= 120s`) MUST use multi-act storyboards and timeline manifests rather than naive clip concatenation.
- **Aspect Ratios**: `16:9`, `9:16`, `1:1` (plus Flow/Vids supported ratios).
- **Languages**: English, Simplified Chinese, or any available TTS/subtitle language.

---

## 2. Resource Scheduling (`Vids First`) & Budget Control

Pricing and quota rules are stored in [quota-pricing.config.json](./resources/quota-pricing.config.json) (with source URLs and verification dates — never hardcode volatile platform policies).

1. **Tier 1 — Google Vids First (Independent Pro Subscription Quota)**:
   - Prefer **Google Vids** for standard narrative/environment shots (`Omni` model, `3–15s`, `720p`/`1080p`, up to 3 reference images, Create/Edit/Animate/Extend), all AI voiceovers (unlimited Gemini TTS, e.g., `Knox`), and all original music (`Lyria 3.5`).
   - **Empirical `1080p` Variant Multiplier Warning**: Live measurement (2026-12-25) confirmed Google Vids `Omni 1080p` defaults to `×3` variants per prompt for **both** text-to-video (`Create`) and reference-image (`Animate`), burning **~3× requested seconds** (e.g., `6s -> 18s`, `7s -> 21s`, `8s -> 24s`; occasional `2×`/`4×` anomalies on partial/retried renders). Always check the live remaining quota label (`您的配额还剩 N 秒`) inside the `Omni` popover and account for `variants` in `budget-estimator.mjs`.
2. **Tier 2 — Google Flow (Hero & High-Complexity Shots)**:
   - Reserve **Google Flow** credits for complex camera choreography, strict multi-shot character consistency, spatial-folding VFX, and continuous `flow_extend` shots.
3. **Mandatory Pre-Production Budget Estimate**:
   - Run `node scripts/budget-estimator.mjs <project-config.json>` before any generation to estimate Vids video seconds, Flow credits, Lyria tracks, and a 15–20% retry buffer.
4. **On-Demand A/B Benchmark**:
   - Only when needed on a real production project (not forced on every project), run a 1-shot controlled comparison (same reference image + prompt on Vids Omni vs Flow Omni) and log Flow credits before/after.
5. **Hard Spending Guardrail**:
   - Never purchase extra credits, enable paid APIs, or spend generation quota without explicit user approval. Always reuse existing local assets first.

---

## 3. Permanent Broadcast Audio Mixing Standard

Full specification in [audio-mixing-standard.md](./resources/audio-mixing-standard.md):
- **Music Base Volume**: **100%** (`1.0`). Never hard-lower background music to 20%–25% globally.
- **Voiceover Base Volume**: **100%** (`1.0`), calibrated gently for clarity.
- **Dynamic Sidechain Ducking**: Full **100%** music during silent/breathing-room passages; smooth dynamic attenuation during speech targeting **~65% reference gain (`-3.7 dB`)**, adapted to speech clarity without pumping or over-attenuation.
- **Broadcast Loudness Targets**: Integrated Loudness **`-16` to `-14 LUFS`**; Final encoded **True Peak `<= -1.0 dBTP`**.
- **Independent Stems**: Always preserve separate **voiceover**, **music**, **ambience**, and **SFX** tracks.
- **Vids Audio Insertion & Subtitle Sync Regression**: Expand scenes **first**, jump to Scene 1 (`00:00.0`), then insert audio; verify zero leading silence (`silencedetect`), `0` subtitle streams on pure music, full-track ear audit, **isolated per-act VO clips** (never slice merged exports), real waveform-aligned SRTs, and **mandatory human full-length watch-through** before final release sign-off.

---

## 4. Competition Compliance & Provenance Isolation

- Track every asset in `provenance-manifest.json` ([provenance-manifest.template.json](./resources/provenance-manifest.template.json)) and validate with `node scripts/validate-assets.mjs`.
- **Strict Platform Isolation**: Each competition's specified AI platform(s) must be tracked independently. **NEVER** label an asset generated by Platform X as generated by Platform Y.

---

## 5. Toolchain, Resilience & Fallback

- **Environment Check**: `node scripts/verify-environment.mjs`
- **Portable Master Assembly & QC**: `node scripts/assemble-and-qc.mjs --manifest <timeline.json> [--project-dir <dir>]`
  - All paths resolved relative to the project/manifest directory (zero hardcoded personal paths).
  - SHA-256 content + parameter hash caching enables instant checkpoint/resume and single-shot regeneration.
  - Built-in **EBU R128 (`I`, `LRA`, `True Peak`)**, dynamic ducking curve verification, and black/freeze-frame detection.
- **Session Persistence & Fallback**: Never ask to re-login when an isolated Chrome profile (`~/.flow-mcp/chrome-profile`) is already signed in. If third-party MCP selectors break due to Google UI updates or locale differences, apply the maintained patch in `patches/` or fall back immediately to Antigravity's built-in `/browser` + local FFmpeg/Remotion.
