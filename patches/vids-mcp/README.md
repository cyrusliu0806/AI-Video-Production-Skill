# `vids-mcp` Upstream Pin & Compatibility Patch

- **Upstream Repository**: `https://github.com/GTAI-1/vids-mcp`
- **Pinned Commit SHA**: `a90da5c3578afc652c256b67a3bf98b5622d55c9`
- **License**: Declared `ISC` in upstream `package.json` (no root `LICENSE` file in upstream commit)
- **Patch File**: `zh-en-locators.patch`

## Why This Patch Exists
Google Vids (`docs.google.com/videos`) ignores `?hl=en` when a Google Account's default language is Simplified Chinese (`zh-CN`), rendering toolbar and panel ARIA labels in Chinese (`插入`, `Google 账号：`, `生成旁白`, `生成音乐`, `字幕`, `重命名`).

`zh-en-locators.patch` updates key ARIA locators in `src/vids.ts` to match both English and Simplified Chinese labels. If Google updates Vids UI labels further, fall back immediately to Antigravity's built-in `/browser` adapter (`adapters/browser/README.md`).
