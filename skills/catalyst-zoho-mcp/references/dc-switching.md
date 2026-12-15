## DC Switching — Catalyst Zoho MCP

Use this reference when the user wants to switch the Catalyst MCP server to a different data center.

---

## DC URL Map

| DC | Region | Server name | MCP URL |
|----|--------|-------------|---------|
| US | United States | `catalyst-us` | `https://zcatalyst.zohomcp.com/mcp/message` |
| EU | Europe | `catalyst-eu` | `https://zcatalyst.zohomcp.eu/mcp/message` |
| IN | India | `catalyst-in` | `https://zcatalyst.zohomcp.in/mcp/message` |
| AU | Australia | `catalyst-au` | `https://zcatalyst.zohomcp.com.au/mcp/message` |
| CA | Canada | `catalyst-ca` | `https://zcatalyst.zohomcp.ca/mcp/message` |
| SA | Saudi Arabia | `catalyst-sa` | `https://zcatalyst.zohomcp.sa/mcp/message` |
| JP | Japan | `catalyst-jp` | `https://zcatalyst.zohomcp.jp/mcp/message` |
| UAE | United Arab Emirates | `catalyst-uae` | `https://zcatalyst.zohomcp.ae/mcp/message` |

---

## How Switching Works

The plugin ships one MCP server per data center for Codex, Cursor and GitHub Copilot, defined in `platforms/<tool>/.mcp.json` and named `catalyst-<dc>` (`catalyst-in`, `catalyst-us`, and so on), because those clients do not expand variables in `url`. **IN is the default.** Switching means turning on the server for the user's DC and turning off the others. Claude Code is different: it ships one `catalyst-by-zoho` server whose host comes from the plugin's `dc_domain` setting. Never edit files under the client's plugin cache, because plugin updates overwrite them.

1. Resolve the DC. Valid values: US, EU, IN, AU, CA, SA, JP, UAE (case-insensitive). If the user did not name one, ask; never infer it from location or a previous session. Reject unsupported values.
2. State the server name and URL from the table above.
3. Apply the client-specific step below.
4. Tell the user to complete the browser login for the new DC (see the last section).
5. Make no `ZohoMCP_*` calls until the new DC's meta-tools are available.

---

## Claude Code

Open `/config` (or the plugin's settings from `/plugin`) and set **Catalyst data center** (`dc_domain`) to the DC's domain: `in`, `com` (US), `eu`, `com.au` (AU), `ca`, `sa`, `jp` or `ae` (UAE). The single `catalyst-by-zoho` server then points to `https://zcatalyst.zohomcp.<domain>/mcp/message`. The value is stored in the user's settings and survives plugin updates. Run `/reload-plugins` (or restart Claude Code), then authenticate with `/mcp` when prompted.

---

## Cursor

Open **Cursor Settings → MCP** (or **Customize → Catalyst By Zoho → MCPs**). Turn on `catalyst-<dc>`, turn off the other `catalyst-*` servers, then click **Connect** on the enabled one.

---

## GitHub Copilot (VS Code)

Run **MCP: List Servers**, start `catalyst-<dc>`, and stop the other `catalyst-*` servers. Reload the window (**Developer: Reload Window**) if the tools do not refresh, then complete OAuth for the new DC.

---

## Codex

Load the `catalyst-switch-dc` skill. It enables exactly one regional server through plugin-scoped policy in `~/.codex/config.toml`. Do not edit the plugin's `.mcp.json`. Restart Codex afterwards so the tool list is rebuilt.

---

## Clients Without Plugin Support (Claude Desktop, Gemini CLI, manual setup)

Add a single `catalyst-by-zoho` server with the DC's URL in the client's own MCP config, or change its `url` to the new DC's URL, then restart the client:

- Claude Desktop: `claude_desktop_config.json` under `mcpServers`
- Gemini CLI: with the extension installed, reinstall it and enter the new `DC_DOMAIN` (for example `eu`), or run `catalyst agents install` after `catalyst login` on that DC; otherwise use the user's Gemini settings under `mcpServers`
- Cursor project override: `.cursor/mcp.json` under `mcpServers`
- VS Code project override: `.vscode/mcp.json` under `servers`

---

## What to Tell the User After Switching

- The active DC is now `<new-dc>` (server `catalyst-<dc>`).
- You'll be prompted to log in to your Zoho account for the new DC. This is expected.
- Your session on the old DC is not affected.
- Until authentication completes, only `authenticate` and `complete_authentication` tools will be visible.

---

## Common Errors

| Error | Cause | Fix |
|-------|-------|-----|
| Empty org list or wrong org after switching | More than one `catalyst-*` server is enabled, or the wrong DC is enabled | Enable only the server for the account's DC and disable the rest |
| Only `authenticate` tool visible after switch | Not yet authorized on the new DC | Complete the browser login flow for that server |
| Switch has no effect | Client has not refreshed its tool list | Restart or reload the client |
