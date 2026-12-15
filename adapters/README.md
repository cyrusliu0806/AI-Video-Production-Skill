# Adapters Overview

- `google-vids/`: Primary Tier-1 video/voiceover/music adapter (`GTAI-1/vids-mcp` + `patches/vids-mcp/zh-en-locators.patch`). Verified on Windows; Chinese UI fallback routes to `browser/`.
- `google-flow/`: Tier-2 hero cinema shot adapter (`GTAI-1/flow-mcp`). Verified on Windows (`Omni 1.2 Flash` 720p + free 1080p upscale, 15/15 shots verified).
- `ffmpeg/`: Primary deterministic timeline assembly, `xfade`, sidechain ducking, subtitle mux/burn-in, and EBU R128 broadcast QC (`scripts/assemble-and-qc.mjs`). Verified on Windows (180s 1080p master).
- `browser/`: Built-in Antigravity `/browser` fallback when Google updates Vids/Flow UI selectors or locales. Verified on Windows (Chinese Vids editor, Knox TTS, Lyria 3.5, AI Video panel audit).
