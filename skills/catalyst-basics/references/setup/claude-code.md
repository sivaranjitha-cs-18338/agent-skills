# Using Catalyst Skills with Claude Code

## Installation

Add the catalyst-skills repo to your Claude Code workspace:

```bash
# From your project directory
git clone https://github.com/catalystbyzoho/agent-skills.git .catalyst-skills
```

Or install via the skills CLI if available:

```bash
npx skills add catalystbyzoho/agent-skills
```

## Skill Activation

Claude Code picks up skills automatically from the `skills/` directory. To verify:

1. Open Claude Code in your Catalyst project directory
2. Ask: "What Catalyst skills are available?"
3. Claude will list the active skills from `skills/catalyst-by-zoho/SKILL.md`

## MCP Setup (Recommended)

Connect Zoho MCP so Claude can manage Catalyst infrastructure directly (create tables, list projects, etc.) without you copying IDs from the console.

**Step 1 — Get your Zoho MCP URL:**
1. Open the Zoho MCP console for your account data center and create or open an MCP server. Console hosts: US [mcp.zoho.com](https://mcp.zoho.com), IN [mcp.zoho.in](https://mcp.zoho.in), EU [mcp.zoho.eu](https://mcp.zoho.eu), AU [mcp.zoho.com.au](https://mcp.zoho.com.au), CA [mcp.zohocloud.ca](https://mcp.zohocloud.ca), JP [mcp.zoho.jp](https://mcp.zoho.jp), SA [mcp.zoho.sa](https://mcp.zoho.sa), UAE [mcp.zoho.ae](https://mcp.zoho.ae)
2. Under **Tools → Config Tools**, search for **"Catalyst by Zoho"** and add it
3. Under **Connections**, set authorization to **"On Demand"**
4. Click **Connect** → copy the server URL the console shows

**Step 2 — Add to Claude Desktop config:**

Edit `~/Library/Application Support/Claude/claude_desktop_config.json` (macOS) or `%APPDATA%\Claude\claude_desktop_config.json` (Windows):

```json
{
  "mcpServers": {
    "zcatalyst": {
      "type": "streamable-http",
      "url": "<paste the Server URL from the Zoho MCP console>"
    }
  }
}
```

Alternatively, copy `platforms/claude/.mcp.json` from this repo into your project root and replace `${user_config.dc_domain}` in the URL with your data center's domain (for example `in`).

## Where the data center setting lives

Installed as a plugin, the server URL is `https://zcatalyst.zohomcp.${user_config.dc_domain}/mcp/message` and the domain comes from the plugin's **Catalyst data center** setting (`userConfig.dc_domain` in `.claude-plugin/plugin.json`, default `in`). The same value reaches the session hook as `CLAUDE_PLUGIN_OPTION_DC_DOMAIN`.

That setting is a Claude Code feature. The Claude desktop app enables and disables plugins for a Claude Code host rather than running them itself, so install and configure the plugin in Claude Code. Run `claude plugin validate .` from a clone to check the manifest before installing.

After saving, restart Claude. Confirm MCP is connected by looking for the `ZohoMCP_*` meta-tools in the tool list. `CatalystbyZoho_*` operations are not listed; they are invoked through `ZohoMCP_executeTool`.

## Pre-flight Checklist

Before asking Claude to write Catalyst code, ensure:

- [ ] `catalyst login` has been run in your terminal
- [ ] `catalyst init` has been run in the project directory
- [ ] `.catalystrc` and `catalyst.json` exist at the project root
- [ ] Zoho MCP is connected and the `ZohoMCP_*` meta-tools appear in Claude (required for project-mutating work)

## Common Errors

| Error | Cause | Fix |
|-------|-------|-----|
| Claude writes files without a project | `.catalystrc` or `catalyst.json` missing | Run `catalyst login` then `catalyst init` |
| MCP tools not appearing | MCP config not saved or Claude not restarted | Save config and fully restart Claude |
| Wrong project context | Multiple projects in `.catalystrc` | Run `catalyst project use <project-name>` first (CLI 1.x: `project:use`) |
