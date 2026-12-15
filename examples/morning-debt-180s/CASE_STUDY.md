# Sanitized Case Study: *Morning Debt · The Sixth Letter* (180-Second Extended Edition)

> **Privacy Notice**: No final MP4, raw clips, WAV audio stems, Google Drive links, personal paths, or account identifiers are stored in this repository. Media assets live in external storage; only sanitized architecture, budget, mixing, and QC records are archived here.

## 1. Production Summary
- **Mode**: `Cinematic Film` / `Game Trailer`
- **Target Duration**: `180.0s` (6 acts, 26 unique shots, 0 repeated clips, 0 static slideshows)
- **Specs Verified (`ffprobe`)**: `1920x1080` (`16:9`), `30 FPS`, `H.264 (yuv420p, CRF 18)`, `AAC 48 kHz Stereo 254 kbps`, `206.61 MiB` (`216.65 MB`), `0` black/freeze anomalies.

## 2. Actual Resource & Cost Accounting (Verified 2026-12-15)
| Category | Source | Count / Duration | Actual Cost |
| :--- | :--- | :--- | :--- |
| Reused 1080p cinema shots | Existing local clips | 9 shots (`72s`) | `0` credits |
| Dynamic Intro & Outro | Programmatic FFmpeg typography | 2 shots (`13s`) | `0` credits |
| New 1080p cinema shots | Google Flow `Omni 1.2 Flash` (`720p` + free `1080p` upscale) | 15 × `8s` (`120s`) | `360` Flow credits (`816 -> 456` remaining) |
| Voiceover (6 acts, ~255 words) | Google Vids Gemini TTS (`Knox`) | 6 clips (`111s` speech, `69s` breathing room) | `0` Flow credits (Vids Pro unlimited) |
| Original Orchestral Score | Google Vids `Lyria 3.5` | 2 full tracks (`2:58`, `3:01`) | `0` Flow credits (Vids Pro quota) |
| Ambience & SFX | Extracted & filtered from 24 clips | 1 stem (`180s`) | `0` credits |

## 3. Verified Audio QC & Lessons Learned
- **EBU R128 Integrated Loudness**: `-15.1 LUFS` (within `-16` to `-14 LUFS` target)
- **Loudness Range (`LRA`)**: `7.2 LU`
- **True Peak**: `-0.6 dBFS` -> **Lesson Learned**: Tightened v1.0.0 default limiter from `0.95` to `0.89` (`<= -1.0 dBTP` headroom).
- **Dynamic Sidechain Ducking**:
  - Orchestral climax silence (`112s–121s`): `0.0 dB` attenuation (`100%` full music).
  - Act 2 speech (`33s–54s`): `-6.7 dB` attenuation (`~46.2%` linear) -> **Lesson Learned**: Tuned v1.0.0 default sidechain ratio from `2.4:1` to `1.8:1` (`threshold=0.035`) to land closer to the `-3.7 dB` (`65%`) reference target.
- **Vids First Opportunity**: Vids Pro (`Omni`, `3–15s`, `720p`/`1080p`, max 3 ref images) was verified read-only after this film; future projects adopt `Vids First` to save Flow credits for hero shots.
- **Status Honesty**: `Vids Omni` live generation quality vs `Flow Omni 1.2 Flash` remains **pending on-demand A/B verification** on the next real production project.
