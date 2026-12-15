# AI Video Production Skill (`v1.0.0`)

**简体中文** | [English](./README.md)

一套独立、可移植、可版本管理的通用 AI 影视自动化制作 Skill 系统，适用于 **Antigravity** 及其他支持 Skills 规范的 Coding Agent，已在《早八欠费了 · 第六封来信》180 秒 26 镜头电影完整版中完成全链路实战验证。

## 核心特性

- **8 种制作模式**：`Cinematic Film`、`Game Trailer`、`Gameplay Showcase`、`Product Promotion`、`Scientific Research Video`、`Educational Video`、`Social Media Content`、`Original AIGC Film`。
- **多幕结构预设**：支持任意目标时长，内置 **60 秒 / 180 秒 / 300 秒** 多幕分镜结构与 `16:9` / `9:16` / `1:1` 画幅规范。
- **`Vids First` 资源调度与预算管理**：优先利用 Google Vids Pro 订阅内独立视频生成、不限次 Gemini TTS 旁白与 Lyria 3.5 原创配乐权益，将 Google Flow 点数留给复杂运镜、高角色一致性与特效镜头；所有额度规则集中在 `resources/quota-pricing.config.json` 可配置维护。
- **永久广播级混音规范**：
  - 音乐基础音量永久 **`100%`**（禁止全片固定压低至 20%–25%）。
  - 旁白期平滑 Sidechain Ducking（参考目标 `65%` / 约 `-3.7 dB`），无旁白平滑恢复 `100%`。
  - 综合响度 **`-16` 至 `-14 LUFS`**，最终编码 **True Peak `<= -1.0 dBTP`**。
  - 保留独立旁白、配乐、环境音与音效音轨。
- **可移植合成与广播级质检（`scripts/assemble-and-qc.mjs`）**：
  - 相对路径驱动，零个人目录硬编码。
  - 基于素材内容 SHA-256 与编码参数的缓存失效机制，支持断点续作与单镜头重渲。
  - 内置 EBU R128（LUFS / LRA / True Peak）、动态压低包络、黑帧/冻结帧与赛事溯源隔离校验。

## 平台验证状态

| 平台 | 状态 |
| :--- | :--- |
| **Windows 11** | ✅ 已实机全链路验证（MCP + 内置浏览器 + 180 秒电影成片 + 自动化测试） |
| **Linux (GitHub Actions CI)** | ✅ 自动化测试持续验证；桌面端 Chrome MCP 待实机验证 |
| **macOS** | ⏳ 已提供安装脚本 `install/install-macos.sh`，待 macOS 实机验证 |

## 快速开始（Windows）

```powershell
git clone https://github.com/cyrusliu0806/AI-Video-Production-Skill.git
cd AI-Video-Production-Skill
npm test
npm run verify-env
powershell -ExecutionPolicy Bypass -File .\install\install-windows.ps1
```

## 存储与隐私边界
- **GitHub**：仅管理 Skill、脚本、模板、补丁、脱敏案例与测试。
- **Google Drive / 本地硬盘**：存放正式 MP4 成片、原始视频素材与 WAV 母带。
- **严禁提交**：任何 Google 登录凭据、Cookie、Chrome Profile、API Key、OAuth/MCP Token 与个人路径（详见 [SECURITY.md](./SECURITY.md)）。
