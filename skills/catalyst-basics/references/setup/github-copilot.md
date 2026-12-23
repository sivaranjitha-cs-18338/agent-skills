# Using Catalyst Skills with GitHub Copilot (VS Code)

## Installation

Add the catalyst-skills repo to your VS Code workspace:

```bash
# From your project directory
git clone https://github.com/catalystbyzoho/agent-skills.git .catalyst-skills
```

Or install via the skills CLI if available:

```bash
npx skills add catalystbyzoho/agent-skills
```

## Skill Activation

GitHub Copilot in VS Code picks up skills from the `skills/` directory. To verify:

1. Open the Copilot Chat panel (Ctrl+Shift+I / Cmd+Shift+I)
2. Ask: "What Catalyst skills are available?"

## MCP Setup (Recommended)

Connect Zoho MCP so Copilot can manage Catalyst infrastructure directly (no console copy-pasting).

**Step 1 — Get your Zoho MCP URL:**
1. Open the Zoho MCP console for your account data center and create or open an MCP server. Console hosts: US [mcp.zoho.com](https://mcp.zoho.com), IN [mcp.zoho.in](https://mcp.zoho.in), EU [mcp.zoho.eu](https://mcp.zoho.eu), AU [mcp.zoho.com.au](https://mcp.zoho.com.au), CA [mcp.zohocloud.ca](https://mcp.zohocloud.ca), JP [mcp.zoho.jp](https://mcp.zoho.jp), SA [mcp.zoho.sa](https://mcp.zoho.sa), UAE [mcp.zoho.ae](https://mcp.zoho.ae)
2. Under **Tools → Config Tools**, search for **"Catalyst by Zoho"** and add it
3. Under **Connections**, set authorization to **"On Demand"**
4. Click **Connect** → copy the server URL the console shows

**Step 2 — Add to VS Code MCP config:**

Create `.vscode/mcp.json` in your workspace root:

```json
{
  "servers": {
    "zcatalyst": {
      "type": "http",
      "url": "<paste the Server URL from the Zoho MCP console>"
    }
  }
}
```

Alternatively, configure globally via **VS Code Settings → MCP** (search "MCP" in Settings UI).

**Step 3 — Use the plugin server, or switch data center:**

The plugin starts on IN (`https://zcatalyst.zohomcp.in/mcp/message`). If your account is in another data center, disable `zcatalyst` and add a server under a different name, using the URL from `../../../catalyst-zoho-mcp/references/dc-switching.md`. Keep the new name different from `zcatalyst`:

```bash
copilot mcp disable zcatalyst
copilot mcp add --transport http zcatalyst-eu https://zcatalyst.zohomcp.eu/mcp/message
```

In VS Code, disable the plugin `zcatalyst` server and add the regional server under another name. Then start the server and complete the browser login.

## Pre-flight Checklist

Before asking Copilot to write Catalyst code, ensure:

- [ ] `catalyst login` has been run in your terminal
- [ ] `catalyst init` has been run in the project directory
- [ ] `.catalystrc` and `catalyst.json` exist at the project root
- [ ] (Optional) MCP Output channel shows `catalyst` server running

## Common Errors

| Error | Cause | Fix |
|-------|-------|-----|
| Copilot writes files without a project | `.catalystrc` or `catalyst.json` missing | Run `catalyst login` then `catalyst init` |
| MCP server not starting | URL in `.vscode/mcp.json` is a placeholder | Replace `<YOUR_ZOHO_MCP_URL>` with the Server URL from the Zoho MCP console for your data center |
| `ZohoMCP_*` meta-tools not appearing in Copilot | `.vscode/mcp.json` not detected or URL invalid | Check the MCP Output channel for errors; verify the URL is the Server URL from the Zoho MCP console for your data center |
| Wrong environment targeted | Zoho MCP defaults to Development | The MCP server targets Development by default — switch explicitly in the Zoho MCP console if needed |
