# Using Catalyst Skills with Codex

> Shared installation and project pre-flight steps are in `setup-common.md`. The Catalyst plugin is an OpenAI plugin template: the user enters the MCP URL for their data center when activating it.

## Skill Activation

Codex loads these skills from the installed Catalyst by Zoho plugin. To verify:

1. Open Codex in your Catalyst project directory.
2. Ask: "What Catalyst skills are available?"
3. Codex should list the Catalyst by Zoho skill index plus the focused Catalyst service skills.

## MCP Setup — Select a Data Center

Catalyst MCP is region-specific for compliance and there is no default: the endpoint is the URL you enter for your account's data center (`US`, `EU`, `IN`, `AU`, `CA`, `SA`, `JP` or `UAE`). To select or change it:

1. Ask Codex: **"Switch Catalyst MCP to `<DC>`."**
2. Codex loads `catalyst-switch-dc` and shows the exact endpoint for that DC.
3. Enter that URL as the Catalyst plugin's server URL in Codex, or ask your workspace administrator to.
4. Restart Codex, then complete the browser OAuth flow for the endpoint.
5. Confirm the `ZohoMCP_*` meta-tools (`ZohoMCP_getSchema`, `ZohoMCP_executeTool`, `ZohoMCP_listTools`, `ZohoMCP_getFeatures`) appear.

The `CatalystbyZoho_*` operations are not listed as tools. They are `tool_name` values passed to `ZohoMCP_executeTool`.

There is no environment variable and no plugin settings form for the data center in Codex. The plugin's `urlTemplates` offer the per-DC URL shapes, and the URL you pick at activation is what gets stored — in both the Codex CLI and the Codex app.

## Common Errors (Codex)

See `setup-common.md` for errors common to all clients. Codex-specific:

| Error | Cause | Fix |
|-------|-------|-----|
| Catalyst skills not appearing | Plugin not installed or the task was opened before installation | Install or update the Catalyst by Zoho plugin, then open a new Codex task |
| No Catalyst MCP URL set | The plugin was activated without a server URL | Enter the URL for your account's DC (see `catalyst-switch-dc`), then restart |
| Empty org list or wrong org | The URL is for a different DC than the account | Enter the correct DC's URL, restart and re-authorize |
| Duplicate `ZohoMCP_*` tool sets after upgrading | The former app-backed connection is still connected | Disconnect the legacy Catalyst app/connector in Codex settings, then restart |
| MCP tools not appearing | Codex was not restarted or regional OAuth is incomplete | Restart Codex, complete browser authorization, then verify the `ZohoMCP_*` tools |
