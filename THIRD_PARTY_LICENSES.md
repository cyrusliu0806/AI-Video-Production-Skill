# Third-Party Licenses & Upstream Dependencies

This repository does **not** vendor third-party MCP repositories in full. Instead, installers clone pinned upstream commits and apply minimal maintained patches.

| Component | Upstream Repository | Pinned Commit | License |
| :--- | :--- | :--- | :--- |
| `vids-mcp` | `https://github.com/GTAI-1/vids-mcp` | `a90da5c3578afc652c256b67a3bf98b5622d55c9` | ISC (declared in upstream `package.json`; no root `LICENSE` file in pinned commit) |
| `flow-mcp` | `https://github.com/GTAI-1/flow-mcp` | `d8bace39a2102fa171bcba3b36008f067ee4829b` | ISC (upstream `LICENSE` & `package.json`) |
| `FFmpeg` / `FFprobe` | `https://ffmpeg.org` (Windows: `Gyan.FFmpeg`) | System binary | LGPL / GPL (invoked as external CLI binary) |
| `AI-Video-Production-Skill` | This repository | `v1.0.0` | MIT |
