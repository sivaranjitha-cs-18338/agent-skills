# Codex Data Center Selection

Codex-only procedure. The plugin declares one `zcatalyst` MCP server as an OpenAI plugin template, so the data center is the server URL the user sets, not a bundled choice.

## Safety Rules

- Catalyst MCP endpoints are region-specific for compliance. Never infer a DC from the user's location, project name, previous session, or available account data.
- Require the user to explicitly choose one of: `US`, `EU`, `IN`, `AU`, `CA`, `SA`, `JP`, `UAE`.
- Show the exact endpoint before the user applies it.
- Do not edit the installed plugin's `.mcp.json` or `~/.codex/plugins/`; plugin updates overwrite them.
- Do not edit OAuth credentials.
- After the URL changes, make no further `ZohoMCP_*` calls in the current session. The old connection stays active until Codex restarts.

## Procedure

1. If the user did not name a supported DC, ask them to choose one. Do not select a default.
2. Give the matching endpoint from the DC table in `../../catalyst-zoho-mcp/references/dc-switching.md`. It fits one of the plugin's URL templates:
   - `https://zcatalyst.zohomcp.{dc}/mcp/message`, where `dc` is `in`, `com`, `eu`, `ca`, `sa`, `jp` or `ae`;
   - `https://zcatalyst.zohomcp.com.{cc}/mcp/message`, where `cc` is `au`.
3. Tell the user to enter that URL as the Catalyst plugin's server URL in Codex (plugin settings), or ask their workspace administrator to set it. To change DC, edit the URL there and complete OAuth again.
4. Tell the user to restart Codex and finish the browser OAuth flow for that endpoint.
5. Stop. Make no Catalyst MCP call until a new session lists the `ZohoMCP_*` meta-tools and the user confirms the org list belongs to the chosen DC.

## Common Errors

| Error | Cause | Fix |
|-------|-------|-----|
| URL rejected when activating the plugin | It does not match a URL template | Use the exact host from the DC table; `AU` is `zcatalyst.zohomcp.com.au` |
| Empty org list or wrong org | The URL points at a different DC than the account | Enter the URL for the account's DC, restart, and re-authorize |
| Old region still answers | Codex has not restarted | Restart Codex and complete OAuth for the new endpoint |
| Two `zcatalyst` server entries | A stale install from the earlier per-DC layout | Remove the plugin, delete its stale `[plugins."catalyst-by-zoho@..."].mcp_servers.zcatalyst-*` entries from `~/.codex/config.toml`, and reinstall |
