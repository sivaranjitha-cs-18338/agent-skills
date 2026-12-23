## DC Switching — Catalyst Zoho MCP

Use this reference when the user wants to switch the Catalyst MCP server to a different data center.

---

## DC URL Map

Cursor and Codex ship one server per DC, so their server name carries the DC suffix. Every other client ships a single server named `zcatalyst`.

| DC | Region | Cursor / Codex server name | MCP URL |
|----|--------|----------------------------|---------|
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

Cursor ships one MCP server per data center in `platforms/cursor/.mcp.json`, named `zcatalyst-<dc>` (`zcatalyst-in`, `zcatalyst-us`, and so on), because Cursor does not expand variables in `url`. Cursor has no per-server enable flag in the plugin file, so all eight servers are listed and the user must enable only their own DC's server and turn off the rest, or the regional tool sets are duplicated. Codex ships the same eight literal servers in `platforms/codex/.mcp.json`, with `zcatalyst-in` enabled and the other seven disabled. Switching Codex DC means enabling the matching server and disabling the rest in `~/.codex/config.toml`. Claude Code ships one `zcatalyst` server whose host comes from the plugin's `dc_domain` setting. GitHub Copilot starts on IN; another data center disables `zcatalyst` and adds a server under a different name. Antigravity ships one `zcatalyst` server whose host comes from the `DC_DOMAIN` plugin variable. Never edit files under the client's plugin cache, because plugin updates overwrite them.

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

Open **Cursor Settings → MCP** (or **Customize → Catalyst By Zoho → MCPs**). Turn on `zcatalyst-<dc>`, turn off the other `zcatalyst-*` servers, then click **Connect** on the enabled one and complete OAuth for the new DC.

---

## GitHub Copilot

The plugin starts on IN (`https://zcatalyst.zohomcp.in/mcp/message`). If the account is in another data center, disable `zcatalyst` and add a server under a different name, using the matching URL from the table. Keep the new name different from `zcatalyst`:

```bash
copilot mcp disable zcatalyst
copilot mcp add --transport http zcatalyst-eu https://zcatalyst.zohomcp.eu/mcp/message
```

In VS Code, disable the plugin `zcatalyst` server and add the regional server under another name. Then complete the browser login for the new DC.

---

## Antigravity

The single `zcatalyst` server (shown as `catalyst-by-zoho_zcatalyst`) uses `https://zcatalyst.zohomcp.${DC_DOMAIN}/mcp/message`. `DC_DOMAIN` is a plugin variable with no default, so the plugin stays off until it is set. Open `/plugin`, select Catalyst by Zoho, set `DC_DOMAIN` to the DC's domain (`in`, `com` for US, `eu`, `com.au` for AU, `ca`, `sa`, `jp` or `ae` for UAE), enable the plugin, then restart the session and complete OAuth for the new DC. To switch later, change the same variable.

---

## Codex

Load the `catalyst-switch-dc` skill. It enables exactly one regional server through plugin-scoped policy in `~/.codex/config.toml`. Do not edit the plugin's `.mcp.json`. Restart Codex afterwards so the tool list is rebuilt.

---

## Clients Without Plugin Support (Claude Desktop, manual setup)

Add a single `zcatalyst` server with the DC's URL in the client's own MCP config, or change its `url` to the new DC's URL, then restart the client:

- Claude Desktop: `claude_desktop_config.json` under `mcpServers`
- Cursor project override: `.cursor/mcp.json` under `mcpServers`
- VS Code project override: `.vscode/mcp.json` under `servers`

---

## What to Tell the User After Switching

- The active DC is now `<new-dc>` (server `zcatalyst-<dc>` in Cursor, Codex, and Copilot after a switch, and `zcatalyst` elsewhere).
- You'll be prompted to log in to your Zoho account for the new DC. This is expected.
- Your session on the old DC is not affected.
- Until authentication completes, only `authenticate` and `complete_authentication` tools will be visible.

---

## Common Errors

| Error | Cause | Fix |
|-------|-------|-----|
| Empty org list or wrong org after switching (Cursor or Codex) | More than one `zcatalyst-*` server is enabled, or the wrong DC is enabled | Enable only the server for the account's DC and disable the rest |
| Empty org list or wrong org after switching (GitHub Copilot) | The plugin `zcatalyst` server is still on, or the user server reused the name `zcatalyst` | Disable `zcatalyst`, add the regional server under a different name, and complete OAuth for that DC |
| Empty org list or wrong org after switching (other clients) | `DC_DOMAIN` or the plugin DC setting does not match the account DC | Set `DC_DOMAIN` or the client's DC setting to the account's domain, restart the client, and complete OAuth for that DC |
| Only `authenticate` tool visible after switch | Not yet authorized on the new DC | Complete the browser login flow for that server |
| Switch has no effect | Client has not refreshed its tool list | Restart or reload the client |
