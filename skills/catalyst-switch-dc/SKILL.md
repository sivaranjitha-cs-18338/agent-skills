---
name: catalyst-switch-dc
description: "Select or change the regional Catalyst Zoho MCP endpoint (data center). Codex runs the bundled helper; other clients follow dc-switching.md. Trigger on 'switch Catalyst DC', 'change MCP region', 'connect to IN DC', 'use EU data center', or 'configure Catalyst MCP region'."
metadata:
  version: "2.0.0"
---

## How It Works

1. **Check the client first.** The helper procedure is for Codex only (`codex plugin list`, `~/.codex/config.toml`). In Claude Code, Cursor, GitHub Copilot or Antigravity, never run `codex` commands or touch `~/.codex/`.
2. **Not in Codex** - load `../catalyst-zoho-mcp/references/dc-switching.md` for the DC table and the steps for the current client. Cursor ships one `zcatalyst-<dc>` server per data center; Claude Code, GitHub Copilot and Antigravity ship one `zcatalyst` server driven by the `dc_domain` setting or the `DC_DOMAIN` variable. Prefer the client's `switch-dc` command when it has one.
3. **In Codex** - load `references/codex-switch.md` and follow it exactly.
4. **Never infer a DC** from the user's location, project name or earlier session; require an explicit choice of `US`, `EU`, `IN`, `AU`, `CA`, `SA`, `JP` or `UAE`, and show the endpoint before applying it.

## Triggers

Use this skill for: "switch Catalyst DC", "change MCP region", "connect to IN DC", "use EU data center", "configure Catalyst MCP region", or "wrong data center".

## References

| Reference | Load when the query is about... |
|-----------|---------------------------------|
| `references/codex-switch.md` | Switching the regional server in Codex: safety rules, helper command, status check |
| `../catalyst-zoho-mcp/references/dc-switching.md` | The DC and endpoint table, and switching steps for every other client |
