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

The plugin ships one `zcatalyst` server whose URL is `https://zcatalyst.zohomcp.${DC_DOMAIN:-in}/mcp/message`. Cursor expands `${DC_DOMAIN:-in}` from the environment or the plugin's `DC_DOMAIN` variable. If `DC_DOMAIN` is unset, the server uses `in`.

| DC | `DC_DOMAIN` |
|----|-------------|
| IN | `in` |
| US | `com` |
| EU | `eu` |
| AU | `com.au` |
| CA | `ca` |
| SA | `sa` |
| JP | `jp` |
| UAE | `ae` |

**Choose a data center:** set `DC_DOMAIN` in the plugin's Configure form, or export it before starting Cursor, for example `export DC_DOMAIN=com` for US. Leave it unset to stay on IN.

Both the Cursor desktop app and the `cursor` CLI use the same plugin: Cursor reads `.cursor-plugin/plugin.json` (falling back to `.claude-plugin/plugin.json`, then `plugin.json`), and the marketplace listing from `.cursor-plugin/marketplace.json` (falling back to `.claude-plugin/marketplace.json`). The desktop app stores the value you enter in Configure with the installed plugin and expands it into the MCP URL, so a GUI launch does not need `DC_DOMAIN` in the environment.

**Authorize:** after the plugin is installed, open **Cursor Settings → MCP**, confirm `zcatalyst` is listed, and click **Connect**. The first MCP call opens a browser to log in with Zoho.

**Tool names:** Cursor exposes the `ZohoMCP_*` meta-tools (`getSchema`, `executeTool`, `listTools`, `getFeatures`). The `CatalystbyZoho_*` names are passed as `tool_name` to `ZohoMCP_executeTool`. Seeing `ZohoMCP_*` means MCP is connected.

To switch later, follow `skills/catalyst-zoho-mcp/references/dc-switching.md`.

A personal Zoho MCP URL from mcp.zoho.com is only needed for a custom server. Put that URL in the project's `.cursor/mcp.json` if you use one.

## Pre-flight Checklist

Before asking Cursor to write Catalyst code, ensure:

- [ ] `catalyst login` has been run in your terminal
- [ ] `catalyst init` has been run in the project directory
- [ ] `.catalystrc` and `catalyst.json` exist at the project root
- [ ] `DC_DOMAIN` matches your account DC, or is unset for IN
- [ ] The `zcatalyst` server is authorized (`ZohoMCP_*` tools appear)

## Common Errors

| Error | Cause | Fix |
|-------|-------|-----|
| Cursor writes files without a project | `.catalystrc` or `catalyst.json` missing | Run `catalyst login` then `catalyst init` |
| MCP not connecting | Plugin MCP server not authorized, or `DC_DOMAIN` unset in a non-IN account | Connect `zcatalyst` in Cursor Settings → MCP, and set `DC_DOMAIN` to the account DC |
| Empty org list or wrong org | `DC_DOMAIN` does not match the account DC | Set the correct domain, restart Cursor, and complete OAuth for that DC |
| MCP URL still contains `${DC_DOMAIN:-in}` | Cursor did not expand the plugin variable | Set `DC_DOMAIN` in the plugin Configure form or export it, then restart Cursor |
