# Using Catalyst Skills with Cursor

## Installation

Install the Catalyst by Zoho plugin from this repository. Cursor reads `.cursor-plugin/plugin.json`, which points MCP at `platforms/cursor/.mcp.json`.

```bash
git clone https://github.com/catalystbyzoho/agent-skills.git
```

Or add the skills from the workspace:

```bash
npx skills add catalystbyzoho/agent-skills
```

## Skill Activation

Cursor loads these skills from the installed Catalyst by Zoho plugin. To verify:

1. Open Cursor in your Catalyst project directory
2. Open the Composer (Cmd+I / Ctrl+I)
3. Ask: "What Catalyst skills are available?"

## MCP Setup

Cursor does not expand variables in a plugin MCP server URL, so the plugin ships one literal server per data center. All eight are listed; enable the one for your account's DC and turn the rest off, or the regional tool sets are duplicated.

| DC | Server name | MCP URL |
|----|-------------|---------|
| IN | `zcatalyst-in` | `https://zcatalyst.zohomcp.in/mcp/message` |
| US | `zcatalyst-us` | `https://zcatalyst.zohomcp.com/mcp/message` |
| EU | `zcatalyst-eu` | `https://zcatalyst.zohomcp.eu/mcp/message` |
| AU | `zcatalyst-au` | `https://zcatalyst.zohomcp.com.au/mcp/message` |
| CA | `zcatalyst-ca` | `https://zcatalyst.zohomcp.ca/mcp/message` |
| SA | `zcatalyst-sa` | `https://zcatalyst.zohomcp.sa/mcp/message` |
| JP | `zcatalyst-jp` | `https://zcatalyst.zohomcp.jp/mcp/message` |
| UAE | `zcatalyst-uae` | `https://zcatalyst.zohomcp.ae/mcp/message` |

**Choose a data center:** open **Cursor Settings → MCP** (or **Customize → Catalyst By Zoho → MCPs**), turn on `zcatalyst-<dc>` for your account, and turn off the other `zcatalyst-*` servers.

Both the Cursor desktop app and the `cursor` CLI use the same plugin: Cursor reads `.cursor-plugin/plugin.json` (falling back to `.claude-plugin/plugin.json`, then `plugin.json`), and the marketplace listing from `.cursor-plugin/marketplace.json` (falling back to `.claude-plugin/marketplace.json`). Because the servers are literal, selecting a DC is a toggle in the app and needs nothing from the environment.

**Authorize:** click **Connect** on the enabled server. The first MCP call opens a browser to log in with Zoho.

**Tool names:** Cursor exposes the `ZohoMCP_*` meta-tools (`getSchema`, `executeTool`, `listTools`, `getFeatures`). The `CatalystbyZoho_*` names are passed as `tool_name` to `ZohoMCP_executeTool`. Seeing `ZohoMCP_*` means MCP is connected.

To switch later, follow `skills/catalyst-zoho-mcp/references/dc-switching.md`.

A personal Zoho MCP URL from mcp.zoho.com is only needed for a custom server. Put that URL in the project's `.cursor/mcp.json` if you use one.

## Pre-flight Checklist

Before asking Cursor to write Catalyst code, ensure:

- [ ] `catalyst login` has been run in your terminal
- [ ] `catalyst init` has been run in the project directory
- [ ] `.catalystrc` and `catalyst.json` exist at the project root
- [ ] Exactly one `zcatalyst-*` server is enabled, and it matches your account DC
- [ ] That server is authorized (`ZohoMCP_*` tools appear)

## Common Errors

| Error | Cause | Fix |
|-------|-------|-----|
| Cursor writes files without a project | `.catalystrc` or `catalyst.json` missing | Run `catalyst login` then `catalyst init` |
| MCP not connecting | The DC's server is disabled or not authorized | Enable `zcatalyst-<dc>` in Cursor Settings → MCP and click Connect |
| Empty org list or wrong org | The enabled server is for a different DC than the account | Enable only the server for the account's DC, restart Cursor, and complete OAuth for that DC |
| Duplicate `ZohoMCP_*` tool sets | More than one `zcatalyst-*` server is enabled | Turn off every server except the account's DC |
