#!/usr/bin/env node
/**
 * Config, Provenance & Privacy/Secret Validator
 * - Validates project-config.json against required fields and permanent audio rules
 * - Validates provenance-manifest.json for strict competition platform isolation
 * - Scans repository/project directory for forbidden secrets, cookies, personal paths, or raw media
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const SUPPORTED_MODES = [
  "Cinematic Film",
  "Game Trailer",
  "Gameplay Showcase",
  "Product Promotion",
  "Scientific Research Video",
  "Educational Video",
  "Social Media Content",
  "Original AIGC Film",
];

export function validateProjectConfig(cfg) {
  const errors = [];
  if (!cfg?.project?.mode || !SUPPORTED_MODES.includes(cfg.project.mode)) {
    errors.push(`Invalid or missing project.mode. Expected one of: ${SUPPORTED_MODES.join(", ")}`);
  }
  if (!cfg?.project?.targetDurationSec || cfg.project.targetDurationSec <= 0) {
    errors.push("project.targetDurationSec must be a positive number.");
  }
  const musicVol = cfg?.audio?.music?.musicVolume;
  if (typeof musicVol === "number" && musicVol < 0.99) {
    errors.push(`Permanent audio standard violation: audio.music.musicVolume must be 1.0 (100%), got ${musicVol}.`);
  }
  const maxTp = cfg?.audioQc?.maxTruePeakDbtp;
  if (typeof maxTp === "number" && maxTp > -1.0) {
    errors.push(`Permanent audio standard violation: audioQc.maxTruePeakDbtp must be <= -1.0 dBTP, got ${maxTp}.`);
  }
  if (cfg?.reuseAndBudget?.forbidUnauthorizedCreditPurchase === false) {
    errors.push("reuseAndBudget.forbidUnauthorizedCreditPurchase must not be disabled.");
  }
  return { valid: errors.length === 0, errors };
}

export function validateProvenance(manifest, competitionCfg = null) {
  const errors = [];
  const assets = manifest?.assets ?? [];
  if (!Array.isArray(assets)) {
    return { valid: false, errors: ["provenance manifest.assets must be an array."] };
  }
  const allowedPlatforms = competitionCfg?.enabled ? (competitionCfg.specifiedAiPlatforms ?? []) : [];
  let totalDur = 0;
  let realGameplayDur = 0;
  let aiDur = 0;

  for (const a of assets) {
    if (!a.assetId || !a.sourceType || !a.actualGeneratorPlatform) {
      errors.push(`Asset missing required provenance fields (assetId, sourceType, actualGeneratorPlatform): ${JSON.stringify(a)}`);
      continue;
    }
    const dur = Number(a.durationSec ?? 0);
    totalDur += dur;
    if (a.sourceType === "real_gameplay") realGameplayDur += dur;
    if (a.sourceType === "ai_video" || a.sourceType === "ai_image") {
      aiDur += dur;
      if (allowedPlatforms.length > 0 && !allowedPlatforms.includes(a.actualGeneratorPlatform)) {
        errors.push(`Competition platform isolation violation on ${a.assetId}: actualGeneratorPlatform="${a.actualGeneratorPlatform}" is not in specifiedAiPlatforms=[${allowedPlatforms.join(", ")}]. Never mislabel generator platforms.`);
      }
    }
  }

  const realGameplayPct = totalDur > 0 ? Number(((realGameplayDur / totalDur) * 100).toFixed(1)) : 0;
  const aiGeneratedPct = totalDur > 0 ? Number(((aiDur / totalDur) * 100).toFixed(1)) : 0;

  if (competitionCfg?.enabled && competitionCfg.contentSourceRatio) {
    const minReal = competitionCfg.contentSourceRatio.realGameplayMinPct ?? 0;
    const maxAi = competitionCfg.contentSourceRatio.aiGeneratedMaxPct ?? 100;
    if (realGameplayPct < minReal) {
      errors.push(`Real gameplay ratio (${realGameplayPct}%) is below competition minimum (${minReal}%).`);
    }
    if (aiGeneratedPct > maxAi) {
      errors.push(`AI generated ratio (${aiGeneratedPct}%) exceeds competition maximum (${maxAi}%).`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    metrics: { totalDur: Number(totalDur.toFixed(2)), realGameplayPct, aiGeneratedPct },
  };
}

const FORBIDDEN_EXTS = new Set([".mp4", ".mov", ".wav", ".mp3", ".m4a", ".mkv", ".avi", ".webm", ".flac"]);
const SECRET_PATTERNS = [
  { name: "Windows personal user path", re: /C:\\Users\\[A-Za-z0-9._-]+\\/i },
  { name: "Google API key", re: /AIza[0-9A-Za-z\-_]{35}/ },
  { name: "GitHub PAT", re: /gh[pousr]_[A-Za-z0-9]{20,}/ },
  { name: "Private key header", re: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/ },
  { name: "Email address (PII)", re: /[A-Za-z0-9._%+-]+@(?:gmail|outlook|hotmail|qq|163|sjtu\.edu)\.[A-Za-z]{2,}/i },
];

export function scanRepoHygiene(rootDir) {
  const issues = [];
  const root = resolve(rootDir);

  function walk(dir) {
    for (const entry of readdirSync(dir)) {
      if (entry === ".git" || entry === "node_modules") continue;
      const full = join(dir, entry);
      const st = statSync(full);
      if (st.isDirectory()) {
        if (/chrome-profile|\.flow-mcp|\.vids-mcp/i.test(entry)) {
          issues.push({ file: full, reason: "Forbidden browser profile directory" });
          continue;
        }
        walk(full);
      } else {
        const ext = extname(entry).toLowerCase();
        if (FORBIDDEN_EXTS.has(ext)) {
          issues.push({ file: full, reason: `Forbidden binary media file (${ext})` });
          continue;
        }
        if (/cookie|oauth|secret|credential|\.env$/i.test(entry) && !entry.endsWith(".template.json")) {
          issues.push({ file: full, reason: "Forbidden sensitive filename" });
          continue;
        }
        // Scan text files < 512KB (skip validator itself where regexes live)
        if (st.size < 512 * 1024 && !full.endsWith("validate-assets.mjs")) {
          const text = readFileSync(full, "utf8");
          for (const pat of SECRET_PATTERNS) {
            if (pat.re.test(text)) {
              issues.push({ file: full, reason: `Matched forbidden pattern: ${pat.name}` });
            }
          }
        }
      }
    }
  }
  walk(root);
  return { clean: issues.length === 0, issues };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const cmd = process.argv[2];
  const target = process.argv[3];
  if (cmd === "--scan-repo") {
    const res = scanRepoHygiene(target ?? process.cwd());
    console.log(JSON.stringify(res, null, 2));
    if (!res.clean) process.exit(1);
  } else if (cmd === "--config" && target) {
    const res = validateProjectConfig(JSON.parse(readFileSync(resolve(target), "utf8")));
    console.log(JSON.stringify(res, null, 2));
    if (!res.valid) process.exit(1);
  } else if (cmd === "--provenance" && target) {
    const prov = JSON.parse(readFileSync(resolve(target), "utf8"));
    const cfg = process.argv[4] ? JSON.parse(readFileSync(resolve(process.argv[4]), "utf8")).competition : null;
    const res = validateProvenance(prov, cfg);
    console.log(JSON.stringify(res, null, 2));
    if (!res.valid) process.exit(1);
  } else {
    console.log("Usage:\n  node scripts/validate-assets.mjs --scan-repo [dir]\n  node scripts/validate-assets.mjs --config <project-config.json>\n  node scripts/validate-assets.mjs --provenance <manifest.json> [project-config.json]");
  }
}
