#!/usr/bin/env node
/**
 * Cross-Platform Environment Verification Script (Windows / macOS / Linux)
 * Checks Node.js, Git, FFmpeg, FFprobe, Google Chrome, and global Skill/MCP paths.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { homedir, platform } from "node:os";
import { join } from "node:path";

function checkCmd(cmd, args = ["--version"]) {
  try {
    const out = execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    return { ok: true, version: out.split(/\r?\n/)[0].trim() };
  } catch {
    // Windows WinGet FFmpeg fallback check
    if (platform() === "win32" && (cmd === "ffmpeg" || cmd === "ffprobe") && process.env.LOCALAPPDATA) {
      const pkgs = join(process.env.LOCALAPPDATA, "Microsoft", "WinGet", "Packages");
      if (existsSync(pkgs)) {
        for (const e of readdirSync(pkgs)) {
          if (e.toLowerCase().includes("ffmpeg")) {
            for (const sub of readdirSync(join(pkgs, e))) {
              const bin = join(pkgs, e, sub, "bin", `${cmd}.exe`);
              if (existsSync(bin)) {
                const out = execFileSync(bin, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
                return { ok: true, version: out.split(/\r?\n/)[0].trim(), path: bin };
              }
            }
          }
        }
      }
    }
    return { ok: false, version: null };
  }
}

function findChrome() {
  const candidates = platform() === "win32"
    ? [
        process.env.VIDS_MCP_CHROME,
        "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
        "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
        process.env.LOCALAPPDATA ? join(process.env.LOCALAPPDATA, "Google", "Chrome", "Application", "chrome.exe") : null,
      ]
    : platform() === "darwin"
      ? [process.env.VIDS_MCP_CHROME, "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"]
      : [process.env.VIDS_MCP_CHROME, "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"];
  return candidates.filter(Boolean).find((p) => existsSync(p)) ?? null;
}

const home = homedir();
const report = {
  platform: platform(),
  node: { ok: Number(process.versions.node.split(".")[0]) >= 20, version: `v${process.versions.node}` },
  git: checkCmd("git", ["--version"]),
  ffmpeg: checkCmd("ffmpeg", ["-version"]),
  ffprobe: checkCmd("ffprobe", ["-version"]),
  chrome: { ok: Boolean(findChrome()), detected: Boolean(findChrome()) },
  globalSkillInstalled: existsSync(join(home, ".gemini", "config", "skills", "ai-video-production", "SKILL.md")),
  globalMcpConfigPresent: existsSync(join(home, ".gemini", "config", "mcp_config.json")),
};

console.log(JSON.stringify(report, null, 2));
if (!report.node.ok || !report.ffmpeg.ok || !report.ffprobe.ok) {
  process.exitCode = 1;
}
