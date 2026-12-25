import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { estimateBudget, loadPricing } from "../scripts/budget-estimator.mjs";
import { scanRepoHygiene, validateProjectConfig, validateProvenance } from "../scripts/validate-assets.mjs";
import { assembleTimeline } from "../scripts/assemble-and-qc.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, "..");

function findFfmpeg() {
  try {
    execFileSync("ffmpeg", ["-version"], { stdio: "ignore" });
    return "ffmpeg";
  } catch {
    const pkgsDir = join(process.env.LOCALAPPDATA ?? "", "Microsoft", "WinGet", "Packages");
    if (existsSync(pkgsDir)) {
      for (const e of readdirSync(pkgsDir)) {
        if (e.toLowerCase().includes("ffmpeg")) {
          for (const sub of readdirSync(join(pkgsDir, e))) {
            const c = join(pkgsDir, e, sub, "bin", "ffmpeg.exe");
            if (existsSync(c)) return c;
          }
        }
      }
    }
    throw new Error("ffmpeg not available for test");
  }
}

test("1. Project config template passes validation & enforces permanent audio rules", () => {
  const cfg = JSON.parse(readFileSync(join(REPO_ROOT, "resources", "project-config.template.json"), "utf8"));
  const res = validateProjectConfig(cfg);
  assert.equal(res.valid, true, JSON.stringify(res.errors));

  // Mutate musicVolume to 0.2 -> must be rejected
  const bad = structuredClone(cfg);
  bad.audio.music.musicVolume = 0.2;
  bad.audioQc.maxTruePeakDbtp = -0.2;
  const badRes = validateProjectConfig(bad);
  assert.equal(badRes.valid, false);
  assert.ok(badRes.errors.some((e) => e.includes("musicVolume")));
  assert.ok(badRes.errors.some((e) => e.includes("maxTruePeakDbtp")));
});

test("2. Budget estimator computes Vids First + Flow Hero + retry buffer accurately", () => {
  const pricing = loadPricing();
  const plan = JSON.parse(readFileSync(join(REPO_ROOT, "examples", "morning-debt-180s", "shot-plan.example.json"), "utf8"));
  const out = estimateBudget(plan, pricing);
  assert.equal(out.totals.totalShots, 26);
  assert.equal(out.totals.reusedShots, 9);
  assert.equal(out.totals.flowShots, 15);
  assert.equal(out.totals.flowCreditsBase, 360);
  assert.equal(out.totals.flowCreditsWithBuffer, 432);
  assert.equal(out.withinAvailableFlowCredits, true);

  // Vids First plan should cost 0 Flow credits for Vids shots
  const vidsFirstPlan = {
    lyriaFullTracks: 2,
    retryBufferPct: 20,
    availableFlowCredits: 100,
    shots: [
      { id: "v1", durationSec: 8, source: "vids" },
      { id: "v2", durationSec: 8, source: "vids" },
      { id: "f1", durationSec: 8, source: "flow", flowModel: "Omni 1.2 Flash (720p)" },
    ],
  };
  const vf = estimateBudget(vidsFirstPlan, pricing);
  assert.equal(vf.totals.vidsSecSingleTake, 16);
  assert.equal(vf.totals.vidsSecBase, 48);
  assert.equal(vf.totals.vidsSecWithBuffer, 58);
  assert.equal(vf.totals.vidsHighVariantShots, 2);
  const vf1x = estimateBudget({ ...vidsFirstPlan, vidsDefaultVariants: 1 }, pricing);
  assert.equal(vf1x.totals.vidsSecBase, 16);
  assert.equal(vf1x.totals.vidsSecWithBuffer, 20);
  assert.equal(vf.totals.flowCreditsBase, 24);
  assert.equal(vf.totals.flowCreditsWithBuffer, 29);
});

test("3. Provenance validator enforces strict competition platform isolation & ratios", () => {
  const compCfg = {
    enabled: true,
    specifiedAiPlatforms: ["google-vids-omni"],
    contentSourceRatio: { realGameplayMinPct: 50, aiGeneratedMaxPct: 50 },
  };
  const goodManifest = {
    assets: [
      { assetId: "g1", durationSec: 10, sourceType: "real_gameplay", actualGeneratorPlatform: "local-obs-capture" },
      { assetId: "a1", durationSec: 10, sourceType: "ai_video", actualGeneratorPlatform: "google-vids-omni" },
    ],
  };
  assert.equal(validateProvenance(goodManifest, compCfg).valid, true);

  const mislabeledManifest = {
    assets: [
      { assetId: "g1", durationSec: 4, sourceType: "real_gameplay", actualGeneratorPlatform: "local-obs-capture" },
      { assetId: "a1", durationSec: 10, sourceType: "ai_video", actualGeneratorPlatform: "google-flow-omni-1.2" },
    ],
  };
  const bad = validateProvenance(mislabeledManifest, compCfg);
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.some((e) => e.includes("isolation violation")));
  assert.ok(bad.errors.some((e) => e.includes("Real gameplay ratio")));
});

test("4. Portable timeline assembly, SHA-256 hash cache invalidation, dynamic ducking & EBU R128 QC", () => {
  const ffmpeg = findFfmpeg();
  const work = mkdtempSync(join(tmpdir(), "avp-skill-test-"));
  try {
    const assets = join(work, "assets");
    mkdirSync(assets, { recursive: true });

    // Generate 3 x 4.0s animated programmatic test clips (with 2 x 0.5s xfade => EXACT 11.0s)
    for (const [id, srcFilter] of [
      ["c1", "testsrc2=size=640x360:rate=30:duration=4.0"],
      ["c2", "smptebars=size=640x360:rate=30:duration=4.0,hue=h='t*40'"],
      ["c3", "testsrc=size=640x360:rate=30:duration=4.0"],
    ]) {
      execFileSync(ffmpeg, [
        "-y", "-v", "error", "-f", "lavfi", "-i", srcFilter,
        "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", join(assets, `${id}.mp4`),
      ]);
    }
    // Voiceover: loud during 1s..5s, completely silent during 6s..11s (stereo)
    execFileSync(ffmpeg, [
      "-y", "-v", "error", "-f", "lavfi", "-i", "sine=frequency=440:sample_rate=48000:duration=11",
      "-af", "volume='if(between(t,1,5),0.55,0.0)':eval=frame", "-ac", "2", join(assets, "vo.wav"),
    ]);
    // Music: steady 11s stereo bed at 100% base volume
    execFileSync(ffmpeg, [
      "-y", "-v", "error", "-f", "lavfi", "-i", "sine=frequency=220:sample_rate=48000:duration=11",
      "-af", "volume=0.28", "-ac", "2", join(assets, "bgm.wav"),
    ]);
    writeFileSync(join(assets, "sub.srt"), "1\n00:00:01,000 --> 00:00:05,000\nAutomated test subtitle.\n", "utf8");

    const manifestPath = join(work, "timeline.json");
    const manifest = {
      outputDir: "out",
      outputFile: "test_11s.mp4",
      video: { width: 640, height: 360, fps: 30, crf: 26, preset: "ultrafast", transitionType: "fade", transitionSec: 0.5 },
      audio: { voiceover: "assets/vo.wav", music: "assets/bgm.wav", musicVolume: 1.0, voiceoverVolume: 1.0, duckingRatio: 2.2, duckingThreshold: 0.03, bitrate: "192k" },
      subtitles: { srtPath: "assets/sub.srt", language: "eng" },
      audioQc: {
        maxTruePeakDbtp: -1.0,
        speechWindow: { start: 1.5, duration: 2.5 },
        silenceWindow: { start: 6.5, duration: 1.5 },
      },
      competition: { maxDurationSec: 12, maxFileSizeMB: 20 },
      segments: [
        { id: "s1", path: "assets/c1.mp4", duration: 4.0 },
        { id: "s2", path: "assets/c2.mp4", duration: 4.0 },
        { id: "s3", path: "assets/c3.mp4", duration: 4.0 },
      ],
    };
    writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));

    // Run 1: cold build
    const r1 = assembleTimeline(manifestPath).report;
    assert.equal(r1.passed, true, JSON.stringify(r1));
    assert.equal(r1.durationSec, 11);
    assert.equal(r1.cachedSegments, 0);
    assert.ok(r1.audioQc.ebuR128.integratedLufs !== null);
    assert.ok(r1.audioQc.ebuR128.truePeakDbtp <= -1.0, `Expected <= -1.0 dBTP, got ${r1.audioQc.ebuR128.truePeakDbtp}`);
    assert.equal(r1.audioQc.duckingCheck.musicFullInSilence, true, JSON.stringify(r1.audioQc.duckingCheck));
    assert.equal(r1.audioQc.duckingCheck.musicDuckedInSpeech, true, JSON.stringify(r1.audioQc.duckingCheck));

    // Run 2: checkpoint/resume full cache hit
    const r2 = assembleTimeline(manifestPath).report;
    assert.equal(r2.cachedSegments, 3);

    // Run 3: modify ONLY c2.mp4 -> hash invalidates ONLY s2 (2 cached, 1 rebuilt)
    execFileSync(ffmpeg, [
      "-y", "-v", "error", "-f", "lavfi", "-i", "testsrc2=size=640x360:rate=30:duration=4.0,hue=h='t*90'",
      "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", join(assets, "c2.mp4"),
    ]);
    const r3 = assembleTimeline(manifestPath).report;
    assert.equal(r3.cachedSegments, 2);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test("5. Repository passes strict privacy, secret, and binary-media exclusion scan", () => {
  const scan = scanRepoHygiene(REPO_ROOT);
  assert.equal(scan.clean, true, JSON.stringify(scan.issues, null, 2));
});
