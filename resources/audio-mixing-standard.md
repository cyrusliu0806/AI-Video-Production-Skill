# Permanent Broadcast Audio Mixing Standard

All projects produced by `AI-Video-Production-Skill` MUST adhere to the following mixing and QC standard.

## 1. Gain & Ducking Rules
- **Background Music Base Gain**: **`100%` (`1.0`)**. Never apply a static 20%–25% global attenuation across the entire timeline.
- **Voiceover Base Gain**: **`100%` (`1.0`)**, with gentle per-voice clarity calibration only as needed.
- **Unspoken Passages**: Music recovers smoothly to **`100%`** (`~0 dB` delta vs raw music stem) so intros, transitions, climaxes, and outros preserve full orchestral/emotional impact.
- **Spoken Passages (Dynamic Sidechain Ducking)**:
  - Reference target attenuation: **`~65%` linear gain (approx. `-3.7 dB`)**, dynamically adapted to voice clarity and orchestral density. Avoid unnecessary over-attenuation (e.g., `-7 dB` or deeper unless required by dense percussion/brass) and avoid pumping artifacts.
  - Recommended FFmpeg baseline: `sidechaincompress=threshold=0.035:ratio=1.8:attack=140:release=600:knee=4`.
  - In Google Vids: assign Voiceover track to `Narrative / 旁白` (`100%`), Music track to `Background / 背景` (`100%`), and enable `Auto-ducking / 自动降低音量`.

## 2. Broadcast Loudness & Peak Targets (EBU R128)
- **Integrated Loudness (`I`)**: **`-16.0` to `-14.0 LUFS`**
- **True Peak (`dBTP`)**: **`<= -1.0 dBTP`** (enforced with smooth peak limiter `alimiter=limit=0.89:attack=5:release=80` to guarantee zero digital or inter-sample clipping)
- **Loudness Range (`LRA`)**: Preserve healthy cinematic dynamics (typically `5–10 LU`).

## 3. Independent Stem Preservation
Always archive separate 48 kHz / Stereo WAV stems:
1. `audio/voiceover/` — Pure narration stem
2. `audio/music/` — Pure original score stem (100% base volume)
3. `audio/ambience/` — Campus/world ambience & subtle SFX bed
4. `audio/master_mix_*.wav` — Final limited master bus

## 4. Automated Audio QC Checks
Verify automatically via `scripts/assemble-and-qc.mjs`:
- EBU R128 `I`, `LRA`, and `True Peak` (`ebur128=peak=true`)
- Silence / accidental muted-track detection (`mean_volume > -80 dB`)
- Dynamic ducking envelope verification (music delta in speech window vs silence window)
- Zero clipping (`True Peak <= -1.0 dBTP`)

## 5. Google Vids Audio Insertion Anchor Check (Mandatory)
When exporting pure `Lyria 3.5` music or isolated `Knox` / Gemini TTS voiceover tracks from Google Vids:
1. **Expand blank scenes FIRST** to cover the full clip duration (e.g., `>= 180s` for full songs, `>= 35–45s` for act voiceovers). Adding scenes (`Ctrl+M` / `New scene`) *after* inserting audio can shift the audio-anchored scene to the tail of the timeline (observed: `175.1s` leading silence before a `5s` music tail!).
2. **Scroll to Scene 1, click Scene 1, and verify the playhead reads `00:00.0 / XX:XX.X`** (or `<= 00:01.5`) before clicking `Insert` / `插入旁白`.
3. **Post-export automated verification**: run `ffmpeg -af silencedetect=n=-45dB:d=1.0` on every exported WAV and abort if leading silence exceeds `1.5s`. Also confirm `ffprobe` reports **`0` subtitle streams** on every pure music export, and perform a full-track ear audit (`0:00–end`) for vocal bleed or harmonic key clashes between movements.

## 6. Subtitle Sync Regression Specification
1. **Isolated Per-Act TTS Exports**: Generate **one separate isolated clip per act** (never slice a single concatenated voiceover export) to eliminate cross-act mid-word clipping.
2. **Waveform-Anchored Cues**: Derive SRT start/end timestamps from each standalone act WAV's real `silencedetect` phrase valleys (cross-checked against embedded Vids `mov_text` timestamps when present).
3. **Zero-Drift & Gap Assertions**: Programmatically assert monotonic cue ordering, zero overlaps, and clean breathing-room gaps between acts (`>= 0.5s`) before burning/muxing subtitles.
4. **Mandatory Human Full-Length Watch-Through**: Automated `silencedetect` alignment cannot alone verify subjective cadence or visual-cut sync across all lines. Mark subtitle sync as `technically aligned — pending full human watch-through` until the encoded final MP4 is watched end-to-end by a human reviewer.
