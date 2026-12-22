---
description: Switch the Catalyst by Zoho MCP server to another data center
argument-hint: "[US|EU|IN|AU|CA|SA|JP|UAE]"
disable-model-invocation: true
---

Switch the Catalyst by Zoho MCP server to the data center specified in `$ARGUMENTS`.

Follow `skills/catalyst-zoho-mcp/references/dc-switching.md` as the canonical procedure (DC table, shared steps, and the GitHub Copilot (VS Code) section).

1. Normalize the requested data center to `US`, `EU`, `IN`, `AU`, `CA`, `SA`, `JP`, or `UAE`. If none was supplied, ask the user to choose; never guess. Reject unsupported values.
2. Resolve the `DC_DOMAIN` value and URL from the reference's DC table.
3. Guide the user through the GitHub Copilot (VS Code) step in the reference. The plugin ships one `zcatalyst` server whose host comes from the `DC_DOMAIN` environment variable; switching means setting that variable and restarting Copilot. Copilot has no settings form for it, and the plugin cannot ship a default because `${DC_DOMAIN:-in}` is rejected as an invalid URL. When the user runs Copilot from a GUI that does not inherit a shell profile, point them at the user-level or VS Code override in the reference. Do not edit files under the client's plugin cache.
4. Report the selected data center, `DC_DOMAIN` value and URL.
5. Tell the user to complete the browser login for the new data center. Do not call `ZohoMCP_*` tools until they are available again.
