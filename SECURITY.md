# Security & Privacy Policy

1. **Zero Credential Persistence in Git**: Never commit `.env`, API keys, OAuth tokens, GitHub PATs, MCP local auth tokens, browser cookies, or Chrome profiles (`~/.flow-mcp/chrome-profile`).
2. **Isolated Browser Sessions**: Local MCP automation must use a dedicated isolated Chrome profile and never touch the user's default browser profile. Authentication is always performed manually by the user.
3. **No Unauthorized Spending**: Workflows and scripts must never purchase credits, enable paid cloud APIs, or submit credit-consuming generations without explicit user approval.
4. **Automated Pre-Commit Hygiene**: Run `node scripts/validate-assets.mjs --scan-repo .` (included in `npm test` and CI) to block personal user paths, private emails, API keys, and large binary media files from entering version control.
