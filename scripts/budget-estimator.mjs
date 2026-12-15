#!/usr/bin/env node
/**
 * Configurable Pre-Production Budget Estimator (Vids First Strategy)
 * Reads pricing/quota policies from resources/quota-pricing.config.json (never hardcoded).
 */
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DEFAULT_PRICING_PATH = resolve(__dirname, "..", "resources", "quota-pricing.config.json");

export function loadPricing(pricingPath = DEFAULT_PRICING_PATH) {
  return JSON.parse(readFileSync(pricingPath, "utf8"));
}

export function computeFlowShotCredits(modelName, durationSec, pricing) {
  const m = pricing.googleFlowPro?.models?.[modelName];
  if (!m) throw new Error(`Unknown Flow model in pricing config: ${modelName}`);
  if (typeof m.fixedCredits === "number") return m.fixedCredits;
  const dur = Math.max(m.durationRangeSec?.[0] ?? 3, Math.min(m.durationRangeSec?.[1] ?? 15, durationSec));
  if (dur <= 10) return dur * m.creditsPerSecUpTo10s;
  return 10 * m.creditsPerSecUpTo10s + (dur - 10) * m.creditsPerSecAbove10s;
}

/**
 * Estimate resource usage for a shot plan under Vids First scheduling.
 * @param {object} plan
 * @param {Array<{id:string, durationSec:number, source?:"reused"|"vids"|"flow"|"programmatic", flowModel?:string}>} plan.shots
 * @param {number} [plan.lyriaFullTracks=2]
 * @param {number} [plan.retryBufferPct]
 * @param {number} [plan.availableFlowCredits]
 * @param {object} [pricing]
 */
export function estimateBudget(plan, pricing = loadPricing()) {
  const retryPct = plan.retryBufferPct ?? pricing.defaults?.retryBufferPct ?? 20;
  const retryMult = 1 + retryPct / 100;

  let reusedShots = 0;
  let reusedSec = 0;
  let vidsShots = 0;
  let vidsSecBase = 0;
  let flowShots = 0;
  let flowSecBase = 0;
  let flowCreditsBase = 0;
  let programmaticShots = 0;

  for (const shot of plan.shots ?? []) {
    const src = shot.source ?? "vids";
    const dur = Number(shot.durationSec ?? 8);
    if (src === "reused") {
      reusedShots++;
      reusedSec += dur;
    } else if (src === "programmatic") {
      programmaticShots++;
    } else if (src === "vids") {
      vidsShots++;
      vidsSecBase += dur;
    } else if (src === "flow") {
      flowShots++;
      flowSecBase += dur;
      flowCreditsBase += computeFlowShotCredits(shot.flowModel ?? "Omni 1.2 Flash (720p)", dur, pricing);
    } else {
      throw new Error(`Unsupported shot source: ${src}`);
    }
  }

  const totalShots = (plan.shots ?? []).length;
  const reuseRatioPct = totalShots > 0 ? Number(((reusedShots / totalShots) * 100).toFixed(1)) : 0;
  const vidsSecWithBuffer = Math.ceil(vidsSecBase * retryMult);
  const flowCreditsWithBuffer = Math.ceil(flowCreditsBase * retryMult);
  const lyriaFullTracks = Number(plan.lyriaFullTracks ?? 2);

  const warnings = [];
  const vidsLimit = pricing.googleVidsPro?.aiVideoMonthlySeconds ?? 500;
  if (vidsSecWithBuffer > vidsLimit) {
    warnings.push(`Estimated Vids seconds with ${retryPct}% retry buffer (${vidsSecWithBuffer}s) exceeds monthly Pro allowance (${vidsLimit}s).`);
  }
  if (typeof plan.availableFlowCredits === "number" && flowCreditsWithBuffer > plan.availableFlowCredits) {
    warnings.push(`Estimated Flow credits with ${retryPct}% retry buffer (${flowCreditsWithBuffer}) exceeds available balance (${plan.availableFlowCredits}).`);
  }

  return {
    pricingVerifiedDate: pricing.verifiedDate,
    strategy: "vids-first",
    retryBufferPct: retryPct,
    totals: {
      totalShots,
      reusedShots,
      reusedSec: Number(reusedSec.toFixed(1)),
      reuseRatioPct,
      programmaticShots,
      vidsShots,
      vidsSecBase: Number(vidsSecBase.toFixed(1)),
      vidsSecWithBuffer,
      flowShots,
      flowSecBase: Number(flowSecBase.toFixed(1)),
      flowCreditsBase,
      flowCreditsWithBuffer,
      lyriaFullTracks,
    },
    withinAvailableFlowCredits: typeof plan.availableFlowCredits === "number"
      ? flowCreditsWithBuffer <= plan.availableFlowCredits
      : null,
    warnings,
  };
}

// CLI entrypoint
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const planPath = process.argv[2];
  if (!planPath) {
    console.log("Usage: node scripts/budget-estimator.mjs <shot-plan.json> [pricing-config.json]");
    process.exit(0);
  }
  const plan = JSON.parse(readFileSync(resolve(planPath), "utf8"));
  const pricing = process.argv[3] ? loadPricing(resolve(process.argv[3])) : loadPricing();
  console.log(JSON.stringify(estimateBudget(plan, pricing), null, 2));
}
