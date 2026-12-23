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

The plugin starts on IN. Cursor does not expand variables in a plugin MCP server URL, and a plugin cannot ship a server switched off, so `platforms/cursor/.mcp.json` contains one server:

| Server name | MCP URL |
|-------------|---------|
| `zcatalyst` | `https://zcatalyst.zohomcp.in/mcp/message` |

If your account is in another data center, turn off `zcatalyst` in **Cursor Settings → MCP**, then add your own server in `~/.cursor/mcp.json` under a different name. Keep the new name different from `zcatalyst`. Use the URL for your DC:

| DC | Server name | MCP URL |
|----|-------------|---------|
| US | `zcatalyst-us` | `https://zcatalyst.zohomcp.com/mcp/message` |
| EU | `zcatalyst-eu` | `https://zcatalyst.zohomcp.eu/mcp/message` |
| AU | `zcatalyst-au` | `https://zcatalyst.zohomcp.com.au/mcp/message` |
| CA | `zcatalyst-ca` | `https://zcatalyst.zohomcp.ca/mcp/message` |
| SA | `zcatalyst-sa` | `https://zcatalyst.zohomcp.sa/mcp/message` |
| JP | `zcatalyst-jp` | `https://zcatalyst.zohomcp.jp/mcp/message` |
| UAE | `zcatalyst-uae` | `https://zcatalyst.zohomcp.ae/mcp/message` |

Example for EU:

```json
{
  "mcpServers": {
    "zcatalyst-eu": {
      "type": "streamable-http",
      "url": "https://zcatalyst.zohomcp.eu/mcp/message"
    }
  }
}
```

Keep `zcatalyst` off after you add the other server, or the regional tool sets are duplicated.

Both the Cursor desktop app and the `cursor` CLI use the same plugin: Cursor reads `.cursor-plugin/plugin.json` (falling back to `.claude-plugin/plugin.json`, then `plugin.json`), and the marketplace listing from `.cursor-plugin/marketplace.json` (falling back to `.claude-plugin/marketplace.json`).

**Authorize:** click **Connect** on the enabled server. The first MCP call opens a browser to log in with Zoho.

**Tool names:** Cursor exposes the `ZohoMCP_*` meta-tools (`getSchema`, `executeTool`, `listTools`, `getFeatures`). The `CatalystbyZoho_*` names are passed as `tool_name` to `ZohoMCP_executeTool`. Seeing `ZohoMCP_*` means MCP is connected.

To switch later, follow `skills/catalyst-zoho-mcp/references/dc-switching.md`.

A personal Zoho MCP URL from mcp.zoho.com is only needed for a custom server. Put that URL in `~/.cursor/mcp.json` if you use one.

## Pre-flight Checklist

Before asking Cursor to write Catalyst code, ensure:

- [ ] `catalyst login` has been run in your terminal
- [ ] `catalyst init` has been run in the project directory
- [ ] `.catalystrc` and `catalyst.json` exist at the project root
- [ ] Exactly one Catalyst MCP server is enabled, and it matches your account DC
- [ ] That server is authorized (`ZohoMCP_*` tools appear)

## Common Errors

| Error | Cause | Fix |
|-------|-------|-----|
| Cursor writes files without a project | `.catalystrc` or `catalyst.json` missing | Run `catalyst login` then `catalyst init` |
| MCP not connecting | The DC's server is disabled or not authorized | Enable the server for your DC in Cursor Settings → MCP and click Connect |
| Empty org list or wrong org | The enabled server is for a different DC than the account | Turn off `zcatalyst` if the account is not IN, add the matching server in `~/.cursor/mcp.json`, restart Cursor, and complete OAuth for that DC |
| Duplicate `ZohoMCP_*` tool sets | `zcatalyst` is still on after another DC server was added | Turn off `zcatalyst` and keep only the account's DC server |
