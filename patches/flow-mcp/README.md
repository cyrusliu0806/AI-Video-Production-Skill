# `flow-mcp` Upstream Pin & Compatibility Notes

- **Upstream Repository**: `https://github.com/GTAI-1/flow-mcp`
- **Pinned Commit SHA**: `d8bace39a2102fa171bcba3b36008f067ee4829b`
- **License**: `ISC` (root `LICENSE` + `package.json`)

## Observed Compatibility Notes (Dec 2026)
1. **New Flow Home Page (`Projects` Tab)**: Flow's updated home page (`flow.google.com/?hl=en`) places `New project` inside the `Projects` tab rather than directly on the landing hero. If `flow_new_project` reports `"no New project button"`, click `Projects` -> `New project` first, then run `flow_status` (`inProject: true`) and `flow_generate`.
2. **Windows Minor Upstream Quirks**:
   - `src/gemini.ts:103` calls `rm -f` (caught silently on Windows; only relevant when using optional Gemini API key).
   - `src/assemble.ts` `removelogo` filter escaping can be fragile with Windows drive paths; prefer `scripts/assemble-and-qc.mjs` for Windows master assembly.
