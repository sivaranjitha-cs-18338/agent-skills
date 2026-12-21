# Codex Data Center Switch

Codex-only procedure for selecting the regional Catalyst MCP server through the bundled helper.

## Safety Rules

- Catalyst MCP endpoints are region-specific for compliance. Never infer a DC from the user's location, project name, previous session, or available account data.
- Require the user to explicitly choose one of: `US`, `EU`, `IN`, `AU`, `CA`, `SA`, `JP`, `UAE`.
- Show the exact endpoint before applying the change.
- Do not edit the installed plugin's `.mcp.json`; it is managed plugin content.
- Do not edit OAuth credentials.
- After changing the configuration, make no further `ZohoMCP_*` calls in the current session. The old connection remains active until Codex restarts.

## Procedure

1. If the user did not specify a supported DC, ask them to choose one. Do not select a default.
2. State the matching endpoint from the DC table in `../../catalyst-zoho-mcp/references/dc-switching.md` and ask for confirmation if the user's request did not already explicitly authorize the switch.

3. Run `codex plugin list --json` and find the enabled entry whose `name` is `catalyst-by-zoho`. Use its `source.path` as `<installed-plugin-path>`. If more than one enabled entry matches, ask which installation to configure.
4. Run the bundled helper with permission to update the user-level Codex configuration:

   ```bash
   node "<installed-plugin-path>/platforms/codex/scripts/switch-dc.js" <DC>
   ```

   The helper:
   - discovers the installed plugin ID using `codex plugin list --json`;
   - updates only `plugins.<plugin-id>.mcp_servers.<regional-server>.enabled` in `~/.codex/config.toml`;
   - disables every other Catalyst regional server;
   - preserves unrelated settings and creates `config.toml.catalyst-dc.bak`;
   - writes the result atomically.

5. If multiple enabled Catalyst plugin installations are reported, ask the user which installation to configure, then rerun:

   ```bash
   node "<installed-plugin-path>/platforms/codex/scripts/switch-dc.js" <DC> --plugin-id "<plugin-id>"
   ```

6. Report the selected DC and endpoint. Tell the user to restart Codex and complete the browser OAuth flow for that regional endpoint.
7. Stop. Do not perform any Catalyst MCP operation until a new session confirms that exactly one regional server is enabled and the `ZohoMCP_*` meta-tools are available.

## Template Install (single server)

Only when Catalyst is installed from the OpenAI plugin template (`platforms/codex-template/`), which declares one `zcatalyst` server instead of eight regional ones. There is no `switch-dc.js` step: the DC is the server URL chosen when the plugin is activated.

1. Ask the user to choose one of `US`, `EU`, `IN`, `AU`, `CA`, `SA`, `JP`, `UAE`. Do not default.
2. Give the matching endpoint from the DC table in `../../catalyst-zoho-mcp/references/dc-switching.md`. It fits `https://zcatalyst.zohomcp.{dc}/mcp/message` (`dc` is `in`, `com`, `eu`, `ca`, `sa`, `jp` or `ae`) or, for AU, `https://zcatalyst.zohomcp.com.{cc}/mcp/message` (`cc` is `au`).
3. Tell the user to enter that URL in the plugin's server URL field in Codex, or to ask their workspace administrator to set it. To change DC, edit the URL and complete OAuth again.
4. Stop. Make no Catalyst MCP calls until a new session lists the `ZohoMCP_*` meta-tools.

## Check Current Selection

```bash
node "<installed-plugin-path>/platforms/codex/scripts/switch-dc.js" --status
```

The status command exits successfully only when exactly one Catalyst regional server is enabled.

## Common Errors

| Error | Cause | Fix |
|-------|-------|-----|
| `codex plugin list` shows no `catalyst-by-zoho` entry | The plugin is not installed or is disabled | Install and enable it, then rerun the helper |
| More than one enabled installation reported | Several marketplaces provide the plugin | Pass `--plugin-id "<plugin-id>"` |
| `config.toml is not valid TOML` | The user configuration has a syntax error | Fix the reported line and column; the helper changes nothing until the file parses |
| `--status` exits non-zero | No regional server, or more than one, is enabled | Run the helper with the chosen DC |
| Template install shows no regional servers | It has one `zcatalyst` server whose URL the user sets | Follow Template Install; `switch-dc.js` does not apply |
| Old region still answers | Codex has not restarted | Restart Codex and complete OAuth for the new endpoint |
