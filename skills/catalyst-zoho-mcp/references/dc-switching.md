## DC Switching — Catalyst Zoho MCP

Use this reference when the user wants to switch the Catalyst MCP server to a different data center.

---

## DC URL Map

| DC | Region | Server name | MCP URL |
|----|--------|-------------|---------|
| US | United States | `zcatalyst-us` | `https://zcatalyst.zohomcp.com/mcp/message` |
| EU | Europe | `zcatalyst-eu` | `https://zcatalyst.zohomcp.eu/mcp/message` |
| IN | India | `zcatalyst-in` | `https://zcatalyst.zohomcp.in/mcp/message` |
| AU | Australia | `zcatalyst-au` | `https://zcatalyst.zohomcp.com.au/mcp/message` |
| CA | Canada | `zcatalyst-ca` | `https://zcatalyst.zohomcp.ca/mcp/message` |
| SA | Saudi Arabia | `zcatalyst-sa` | `https://zcatalyst.zohomcp.sa/mcp/message` |
| JP | Japan | `zcatalyst-jp` | `https://zcatalyst.zohomcp.jp/mcp/message` |
| UAE | United Arab Emirates | `zcatalyst-uae` | `https://zcatalyst.zohomcp.ae/mcp/message` |

---

## How Switching Works

The plugin ships one MCP server per data center for Cursor, defined in `platforms/cursor/.mcp.json` and named `zcatalyst-<dc>` (`zcatalyst-in`, `zcatalyst-us`, and so on), because Cursor does not expand variables in `url`. Cursor has no per-server enable flag in the plugin file, so all eight servers are listed and the user must enable only their own DC's server and turn off the rest, or the regional tool sets are duplicated. Codex ships one `zcatalyst` server declared as an OpenAI plugin template (`platforms/codex/.mcp.json`) with the URL templates `https://zcatalyst.zohomcp.{dc}/mcp/message` and `https://zcatalyst.zohomcp.com.{cc}/mcp/message`; the user sets the real URL for their DC when activating the plugin. Claude Code ships one `zcatalyst` server whose host comes from the plugin's `dc_domain` setting, and GitHub Copilot ships one `zcatalyst` server whose host comes from the `DC_DOMAIN` environment variable. Never edit files under the client's plugin cache, because plugin updates overwrite them.

1. Resolve the DC. Valid values: US, EU, IN, AU, CA, SA, JP, UAE (case-insensitive). If the user did not name one, ask; never infer it from location or a previous session. Reject unsupported values.
2. State the server name and URL from the table above.
3. Apply the client-specific step below.
4. Tell the user to complete the browser login for the new DC (see the last section).
5. Make no `ZohoMCP_*` calls until the new DC's meta-tools are available.

---

## Claude Code

Open `/config` (or the plugin's settings from `/plugin`) and set **Catalyst data center** (`dc_domain`) to the DC's domain: `in`, `com` (US), `eu`, `com.au` (AU), `ca`, `sa`, `jp` or `ae` (UAE). The single `zcatalyst` server then points to `https://zcatalyst.zohomcp.<domain>/mcp/message`. The value is stored in the user's settings and survives plugin updates. Run `/reload-plugins` (or restart Claude Code), then authenticate with `/mcp` when prompted.

---

## Cursor

Open **Cursor Settings → MCP** (or **Customize → Catalyst By Zoho → MCPs**). Turn on `zcatalyst-<dc>`, turn off the other `zcatalyst-*` servers, then click **Connect** on the enabled one.

---

## GitHub Copilot

The single `zcatalyst` server uses `https://zcatalyst.zohomcp.${DC_DOMAIN}/mcp/message`. Copilot expands `${DC_DOMAIN}` from the environment, so export it with the DC's domain (`in`, `com` for US, `eu`, `com.au` for AU, `ca`, `sa`, `jp` or `ae` for UAE) before starting Copilot, for example `export DC_DOMAIN=in` in the shell profile. There is no default: if `DC_DOMAIN` is unset the server fails with an invalid URL. Restart Copilot after changing it, then complete OAuth for the new DC.

---

## Antigravity

The single `zcatalyst` server (shown as `catalyst-by-zoho_zcatalyst`) uses `https://zcatalyst.zohomcp.${DC_DOMAIN}/mcp/message`. `DC_DOMAIN` is a plugin variable with no default, so the plugin stays off until it is set. Open `/plugin`, select Catalyst by Zoho, set `DC_DOMAIN` to the DC's domain (`in`, `com` for US, `eu`, `com.au` for AU, `ca`, `sa`, `jp` or `ae` for UAE), enable the plugin, then restart the session and complete OAuth for the new DC. To switch later, change the same variable.

---

## Codex

Load the `catalyst-switch-dc` skill. The DC is the server URL the user entered for the plugin (it must match a URL template from the table above), so switching means editing that URL in Codex's plugin settings and re-authorizing. Do not edit the plugin's `.mcp.json`. Restart Codex afterwards so the tool list is rebuilt.

---

## Clients Without Plugin Support (Claude Desktop, manual setup)

Add a single `zcatalyst` server with the DC's URL in the client's own MCP config, or change its `url` to the new DC's URL, then restart the client:

- Claude Desktop: `claude_desktop_config.json` under `mcpServers`
- Cursor project override: `.cursor/mcp.json` under `mcpServers`
- VS Code project override: `.vscode/mcp.json` under `servers`

---

## What to Tell the User After Switching

- The active DC is now `<new-dc>` (server `zcatalyst-<dc>`).
- You'll be prompted to log in to your Zoho account for the new DC. This is expected.
- Your session on the old DC is not affected.
- Until authentication completes, only `authenticate` and `complete_authentication` tools will be visible.

---

## Common Errors

| Error | Cause | Fix |
|-------|-------|-----|
| Empty org list or wrong org after switching | More than one `zcatalyst-*` server is enabled, or the wrong DC is enabled | Enable only the server for the account's DC and disable the rest |
| Only `authenticate` tool visible after switch | Not yet authorized on the new DC | Complete the browser login flow for that server |
| Switch has no effect | Client has not refreshed its tool list | Restart or reload the client |
