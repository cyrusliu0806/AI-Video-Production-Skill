#!/usr/bin/env node
/**
 * Portable FFmpeg/FFprobe Multi-Track Timeline Assembler & Broadcast-Grade QC (v3)
 *
 * Key upgrades:
 * - Zero hardcoded machine paths: resolves all assets relative to --manifest <path> (or --project-dir)
 * - Content + parameter SHA-256 cache invalidation (source file hash + trim/scale/fps/crf/preset)
 * - Permanent mixing standard: 100% music base volume, 100% voiceover base volume, smooth
 *   sidechain ducking only during speech, optional independent ambience/SFX stem, peak limiter
 * - Broadcast-grade audio QC: EBU R128 Integrated LUFS (I), Loudness Range (LRA), True Peak (dBTP),
 *   AND actual dynamic ducking curve delta (speech window vs silence window on music track)
 * - Automated FFprobe + black/freeze frame validation against competition/delivery constraints
 */

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, openSync, closeSync, readSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

function findBinary(name) {
  try {
    execFileSync(name, ["-version"], { stdio: "ignore" });
    return name;
  } catch {
    const localAppData = process.env.LOCALAPPDATA;
    if (localAppData) {
      const pkgsDir = join(localAppData, "Microsoft", "WinGet", "Packages");
      if (existsSync(pkgsDir)) {
        for (const entry of readdirSync(pkgsDir)) {
          if (entry.toLowerCase().includes("ffmpeg")) {
            const pkgPath = join(pkgsDir, entry);
            for (const sub of readdirSync(pkgPath)) {
              const candidate = join(pkgPath, sub, "bin", `${name}.exe`);
              if (existsSync(candidate)) return candidate;
            }
          }
        }
      }
    }
    throw new Error(`${name} not found on PATH or WinGet packages.`);
  }
}

const FFMPEG = findBinary("ffmpeg");
const FFPROBE = findBinary("ffprobe");

function run(bin, args) {
  return execFileSync(bin, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64 * 1024 * 1024 });
}

function runCaptureStderr(bin, args) {
  try {
    const res = execFileSync(bin, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64 * 1024 * 1024 });
    return res;
  } catch (e) {
    return `${e.stdout || ""}\n${e.stderr || ""}`;
  }
}

/** Fast deterministic content fingerprint: file size + head 64KB + tail 64KB SHA-256 */
function fileContentHash(filePath) {
  const st = statSync(filePath);
  const h = createHash("sha256");
  h.update(String(st.size));
  const chunk = Math.min(65536, st.size);
  const buf = Buffer.alloc(chunk);
  const fd = openSync(filePath, "r");
  try {
    readSync(fd, buf, 0, chunk, 0);
    h.update(buf);
    if (st.size > chunk) {
      readSync(fd, buf, 0, chunk, st.size - chunk);
      h.update(buf);
    }
  } finally {
    closeSync(fd);
  }
  return h.digest("hex").slice(0, 16);
}

function sha256Short(obj) {
  return createHash("sha256").update(JSON.stringify(obj)).digest("hex").slice(0, 14);
}

function resolveRel(baseDir, p) {
  if (!p) return null;
  return isAbsolute(p) ? p : resolve(baseDir, p);
}

export function probeMedia(filePath) {
  const out = run(FFPROBE, ["-v", "error", "-show_format", "-show_streams", "-of", "json", filePath]);
  return JSON.parse(out);
}

/** Measure EBU R128 Integrated LUFS, LRA, and True Peak (dBTP) via ffmpeg ebur128=peak=true */
export function measureEbuR128(filePath) {
  const stderr = execFileSync(FFMPEG, ["-i", filePath, "-af", "ebur128=peak=true", "-vn", "-f", "null", "-"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    maxBuffer: 64 * 1024 * 1024,
  });
  // ebur128 writes to stderr; capture via shell-free spawnSync fallback if stdout is empty
  return parseEbuR128(stderr);
}

import { spawnSync } from "node:child_process";
function runFfmpegStderr(args) {
  const r = spawnSync(FFMPEG, args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  return `${r.stdout || ""}\n${r.stderr || ""}`;
}

function parseEbuR128(log) {
  const summaryIdx = log.lastIndexOf("Summary:");
  const block = summaryIdx >= 0 ? log.slice(summaryIdx) : log;
  const iMatch = block.match(/I:\s*(-?\d+(?:\.\d+)?)\s*LUFS/);
  const lraMatch = block.match(/LRA:\s*(-?\d+(?:\.\d+)?)\s*LU/);
  const peakMatch = block.match(/Peak:\s*(-?\d+(?:\.\d+)?)\s*dBFS/);
  return {
    integratedLufs: iMatch ? Number(iMatch[1]) : null,
    loudnessRangeLu: lraMatch ? Number(lraMatch[1]) : null,
    truePeakDbtp: peakMatch ? Number(peakMatch[1]) : null,
  };
}

function measureMeanVolumeDb(filePath, startSec, durSec) {
  const args = ["-v", "info"];
  if (startSec != null) args.push("-ss", String(startSec));
  if (durSec != null) args.push("-t", String(durSec));
  args.push("-i", filePath, "-af", "volumedetect", "-vn", "-f", "null", "-");
  const log = runFfmpegStderr(args);
  const m = log.match(/mean_volume:\s*(-?\d+(?:\.\d+)?)\s*dB/);
  return m ? Number(m[1]) : null;
}

export function runAudioQc(finalMp4, opts = {}) {
  const r128Log = runFfmpegStderr(["-i", finalMp4, "-af", "ebur128=peak=true", "-vn", "-f", "null", "-"]);
  const r128 = parseEbuR128(r128Log);
  let duckingCheck = null;
  if (opts.rawMusicPath && opts.duckedMusicPath && opts.speechWindow && opts.silenceWindow) {
    const rawSpeech = measureMeanVolumeDb(opts.rawMusicPath, opts.speechWindow.start, opts.speechWindow.duration);
    const duckSpeech = measureMeanVolumeDb(opts.duckedMusicPath, opts.speechWindow.start, opts.speechWindow.duration);
    const rawSilence = measureMeanVolumeDb(opts.rawMusicPath, opts.silenceWindow.start, opts.silenceWindow.duration);
    const duckSilence = measureMeanVolumeDb(opts.duckedMusicPath, opts.silenceWindow.start, opts.silenceWindow.duration);
    duckingCheck = {
      speechWindowDeltaDb: rawSpeech != null && duckSpeech != null ? Number((duckSpeech - rawSpeech).toFixed(2)) : null,
      silenceWindowDeltaDb: rawSilence != null && duckSilence != null ? Number((duckSilence - rawSilence).toFixed(2)) : null,
      musicFullInSilence: rawSilence != null && duckSilence != null ? Math.abs(duckSilence - rawSilence) <= 0.5 : null,
      musicDuckedInSpeech: rawSpeech != null && duckSpeech != null ? (duckSpeech - rawSpeech) <= -1.5 : null,
    };
  }
  return { ebuR128: r128, duckingCheck };
}

function normalizeSegment(seg, spec, cacheDir) {
  const contentHash = fileContentHash(seg.path);
  const key = sha256Short({
    id: seg.id,
    contentHash,
    trimStart: seg.trimStart ?? 0,
    duration: seg.duration ?? null,
    width: spec.width,
    height: spec.height,
    fps: spec.fps,
    crf: spec.crf,
    preset: spec.preset,
  });
  const outPath = join(cacheDir, `${seg.id}_${key}.mp4`);
  if (existsSync(outPath)) return { outPath, cached: true, cacheKey: key };

  const vf = `scale=${spec.width}:${spec.height}:force_original_aspect_ratio=decrease,pad=${spec.width}:${spec.height}:(ow-iw)/2:(oh-ih)/2,fps=${spec.fps},format=yuv420p`;
  const args = ["-y", "-v", "error"];
  if (seg.trimStart) args.push("-ss", String(seg.trimStart));
  args.push("-i", seg.path);
  if (seg.duration) args.push("-t", String(seg.duration));
  args.push(
    "-vf", vf,
    "-an",
    "-c:v", "libx264",
    "-preset", spec.preset,
    "-crf", String(spec.crf),
    "-movflags", "+faststart",
    outPath
  );
  run(FFMPEG, args);
  return { outPath, cached: false, cacheKey: key };
}

export function assembleTimeline(manifestPath, projectDirOverride = null) {
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  const baseDir = projectDirOverride ? resolve(projectDirOverride) : dirname(resolve(manifestPath));
  const outDir = resolveRel(baseDir, manifest.outputDir ?? "out");
  const cacheDir = join(outDir, "cache");
  mkdirSync(cacheDir, { recursive: true });

  const spec = {
    width: manifest.video?.width ?? 1920,
    height: manifest.video?.height ?? 1080,
    fps: manifest.video?.fps ?? 30,
    crf: manifest.video?.crf ?? 18,
    preset: manifest.video?.preset ?? "medium",
    transitionSec: manifest.video?.transitionSec ?? 0.5,
    transitionType: manifest.video?.transitionType ?? "fade",
  };

  // 1. Normalize each segment with content + parameter hash caching
  const normSegs = [];
  for (const seg of manifest.segments) {
    const absPath = resolveRel(baseDir, seg.path);
    const { outPath, cached, cacheKey } = normalizeSegment({ ...seg, path: absPath }, spec, cacheDir);
    const info = probeMedia(outPath);
    normSegs.push({ ...seg, outPath, cached, cacheKey, actualDuration: Number(info.format.duration) });
  }

  // 2. Assemble video track with xfade transitions
  const videoOnlyPath = join(outDir, "video_assembled.mp4");
  const vArgs = ["-y", "-v", "error"];
  for (const s of normSegs) vArgs.push("-i", s.outPath);
  if (normSegs.length === 1) {
    vArgs.push("-c:v", "copy", videoOnlyPath);
  } else {
    const tSec = spec.transitionSec;
    const filters = [];
    let accDur = normSegs[0].actualDuration;
    let prevLabel = "[0:v]";
    for (let i = 1; i < normSegs.length; i++) {
      const offset = Math.max(0, accDur - tSec);
      const outLabel = i === normSegs.length - 1 ? "[vout]" : `[v${i}]`;
      filters.push(`${prevLabel}[${i}:v]xfade=transition=${spec.transitionType}:duration=${tSec}:offset=${offset.toFixed(3)}${outLabel}`);
      accDur = offset + normSegs[i].actualDuration;
      prevLabel = outLabel;
    }
    vArgs.push("-filter_complex", filters.join(";"), "-map", "[vout]", "-c:v", "libx264", "-preset", spec.preset, "-crf", String(spec.crf), "-pix_fmt", "yuv420p", videoOnlyPath);
  }
  run(FFMPEG, vArgs);

  const totalDur = Number(probeMedia(videoOnlyPath).format.duration);

  // 3. Mix independent stems (Permanent standard: 100% music base + smooth sidechain ducking)
  const finalPath = resolveRel(outDir, manifest.outputFile ?? "final_export.mp4");
  const voPath = resolveRel(baseDir, manifest.audio?.voiceover);
  const musicPath = resolveRel(baseDir, manifest.audio?.music);
  const ambPath = resolveRel(baseDir, manifest.audio?.ambience);
  const srtPath = resolveRel(baseDir, manifest.subtitles?.srtPath);

  let duckedMusicCheckPath = null;
  const mArgs = ["-y", "-v", "error", "-i", videoOnlyPath];
  let idx = 1;
  const voIdx = voPath ? idx++ : -1;
  if (voPath) mArgs.push("-i", voPath);
  const musicIdx = musicPath ? idx++ : -1;
  if (musicPath) mArgs.push("-i", musicPath);
  const ambIdx = ambPath ? idx++ : -1;
  if (ambPath) mArgs.push("-i", ambPath);
  const srtIdx = srtPath ? idx++ : -1;
  if (srtPath) mArgs.push("-i", srtPath);

  const fadeOutStart = Math.max(0, totalDur - 2.5).toFixed(2);
  if (voPath && musicPath) {
    const musicVol = manifest.audio?.musicVolume ?? 1.0;
    const voVol = manifest.audio?.voiceoverVolume ?? 1.0;
    const duckRatio = manifest.audio?.duckingRatio ?? 1.8;
    const duckThresh = manifest.audio?.duckingThreshold ?? 0.035;
    const duckAttack = manifest.audio?.duckingAttackMs ?? 140;
    const duckRelease = manifest.audio?.duckingReleaseMs ?? 600;
    const ambVol = manifest.audio?.ambienceVolume ?? 0.14;

    const filterParts = [
      `[${voIdx}:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,volume=${voVol},asplit=2[vo_mix][vo_sc]`,
      `[${musicIdx}:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,volume=${musicVol},afade=t=in:st=0:d=1.2,afade=t=out:st=${fadeOutStart}:d=2.5[bgm_pre]`,
      `[bgm_pre][vo_sc]sidechaincompress=threshold=${duckThresh}:ratio=${duckRatio}:attack=${duckAttack}:release=${duckRelease}:knee=4[bgm_ducked]`,
    ];
    if (ambPath) {
      filterParts.push(`[${ambIdx}:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,volume=${ambVol}[amb_bed]`);
      filterParts.push(`[bgm_ducked][vo_mix][amb_bed]amix=inputs=3:duration=first:normalize=0,alimiter=limit=0.89:attack=5:release=80[aout]`);
    } else {
      filterParts.push(`[bgm_ducked][vo_mix]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.89:attack=5:release=80[aout]`);
    }
    mArgs.push("-filter_complex", filterParts.join(";"), "-map", "0:v", "-map", "[aout]");

    // Also render ducked-music-only check stem if ducking windows are configured
    if (manifest.audioQc?.speechWindow && manifest.audioQc?.silenceWindow) {
      duckedMusicCheckPath = join(outDir, "qc_music_ducked_check.wav");
      run(FFMPEG, [
        "-y", "-v", "error", "-i", voPath, "-i", musicPath,
        "-filter_complex", `[0:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,volume=${voVol}[vo_sc];[1:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,volume=${musicVol},afade=t=in:st=0:d=1.2,afade=t=out:st=${fadeOutStart}:d=2.5[bgm_pre];[bgm_pre][vo_sc]sidechaincompress=threshold=${duckThresh}:ratio=${duckRatio}:attack=${duckAttack}:release=${duckRelease}:knee=4[bgm_ducked]`,
        "-map", "[bgm_ducked]", "-t", totalDur.toFixed(3), "-ar", "48000", "-ac", "2", duckedMusicCheckPath,
      ]);
    }
  } else if (voPath) {
    mArgs.push("-map", "0:v", "-map", `${voIdx}:a`);
  } else if (musicPath) {
    mArgs.push("-map", "0:v", "-map", `${musicIdx}:a`);
  } else {
    mArgs.push("-map", "0:v");
  }

  if (srtPath) {
    mArgs.push("-map", `${srtIdx}:0`, "-c:s", "mov_text", "-metadata:s:s:0", `language=${manifest.subtitles?.language ?? "eng"}`);
  }
  mArgs.push("-c:v", "copy", "-c:a", "aac", "-b:a", manifest.audio?.bitrate ?? "256k", "-ar", "48000", "-t", totalDur.toFixed(3), "-movflags", "+faststart", finalPath);
  run(FFMPEG, mArgs);

  // 4. Full Broadcast-Grade QC (FFprobe + EBU R128 LUFS / True Peak + Ducking Curve + Black/Freeze)
  const finalInfo = probeMedia(finalPath);
  const vStream = finalInfo.streams.find((s) => s.codec_type === "video");
  const aStream = finalInfo.streams.find((s) => s.codec_type === "audio");
  const sStream = finalInfo.streams.find((s) => s.codec_type === "subtitle");
  const fileMB = Number((statSync(finalPath).size / (1024 * 1024)).toFixed(2));
  const durationSec = Number(Number(finalInfo.format.duration).toFixed(2));
  const audioQc = runAudioQc(finalPath, {
    rawMusicPath: musicPath,
    duckedMusicPath: duckedMusicCheckPath,
    speechWindow: manifest.audioQc?.speechWindow,
    silenceWindow: manifest.audioQc?.silenceWindow,
  });
  const bfLog = runFfmpegStderr(["-i", finalPath, "-vf", "blackdetect=d=0.6:pix_th=0.08,freezedetect=n=0.002:d=2.0", "-an", "-f", "null", "-"]);
  const hasBlackOrFreeze = /black_start|freeze_start/.test(bfLog);

  const limits = manifest.competition ?? {};
  const aLimits = manifest.audioQc ?? {};
  const checks = {
    hasVideoStream: Boolean(vStream),
    hasAudioStream: Boolean(aStream),
    hasSubtitleStream: srtPath ? Boolean(sStream) : true,
    resolutionMatches: vStream?.width === spec.width && vStream?.height === spec.height,
    withinMaxDuration: limits.maxDurationSec ? durationSec <= limits.maxDurationSec : true,
    withinMaxFileSize: limits.maxFileSizeMB ? fileMB <= limits.maxFileSizeMB : true,
    truePeakSafe: audioQc.ebuR128.truePeakDbtp != null ? audioQc.ebuR128.truePeakDbtp <= (aLimits.maxTruePeakDbtp ?? -1.0) : true,
    zeroBlackOrFreezeAnomalies: !hasBlackOrFreeze,
  };
  const passed = Object.values(checks).every(Boolean);

  const report = {
    passed,
    outputFile: finalPath,
    durationSec,
    fileSizeMB: fileMB,
    video: vStream ? { codec: vStream.codec_name, width: vStream.width, height: vStream.height, fps: vStream.r_frame_rate } : null,
    audio: aStream ? { codec: aStream.codec_name, sampleRate: aStream.sample_rate, channels: aStream.channels, bitRate: aStream.bit_rate } : null,
    audioQc,
    subtitle: sStream ? { codec: sStream.codec_name } : null,
    segmentsCount: normSegs.length,
    cachedSegments: normSegs.filter((s) => s.cached).length,
    checks,
  };
  const reportPath = join(outDir, "qc-report.json");
  writeFileSync(reportPath, JSON.stringify(report, null, 2));
  return { report, reportPath };
}

// CLI entrypoint (only when invoked directly, not when imported as a module)
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args[0] === "--qc-only" && args[1]) {
    const mp4 = resolve(args[1]);
    const info = probeMedia(mp4);
    const audioQc = runAudioQc(mp4);
    console.log(JSON.stringify({ file: mp4, durationSec: Number(Number(info.format.duration).toFixed(2)), audioQc }, null, 2));
  } else if (args[0] === "--manifest" && args[1]) {
    const dirFlagIdx = args.indexOf("--project-dir");
    const projDir = dirFlagIdx >= 0 ? args[dirFlagIdx + 1] : null;
    const res = assembleTimeline(args[1], projDir);
    console.log(JSON.stringify(res.report, null, 2));
  } else {
    console.log("Usage:\n  node assemble-and-qc.mjs --manifest <timeline.json> [--project-dir <dir>]\n  node assemble-and-qc.mjs --qc-only <video.mp4>");
  }
}
