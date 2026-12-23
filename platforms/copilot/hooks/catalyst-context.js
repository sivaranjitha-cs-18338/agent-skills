#!/usr/bin/env node
/*
 * SessionStart hook — Catalyst workspace context bootstrap + prerequisite check.
 * Shared probe and workspace logic live in platforms/shared/session-context.js.
 * This adapter supplies Copilot MCP discovery and Copilot CLI / VS Code output.
 */

const path = require('path');
const shared = require('../../shared/session-context.js');

function dcLabelFromUrl(url) {
  if (/\$\{DC_DOMAIN\}/.test(String(url || ''))) {
    const v = process.env.DC_DOMAIN;
    if (!v) return 'unknown: DC_DOMAIN is not set, so the server cannot connect';
    return shared.DC_LABELS[v] || 'unrecognised DC_DOMAIN';
  }
  return shared.dcLabelFromHost(url);
}

function findCatalystMcp(projectRoot) {
  const seen = new Set();
  const candidates = [];
  const add = (dir, label) => {
    if (!dir) return;
    const p = path.join(dir, '.mcp.json');
    if (seen.has(p)) return;
    seen.add(p);
    candidates.push({ p, label });
  };
  add(projectRoot, 'project');
  add(process.cwd(), 'cwd');
  const copilotRoot = process.env.PLUGIN_ROOT || process.env.COPILOT_PLUGIN_ROOT || process.env.CLAUDE_PLUGIN_ROOT;
  add(copilotRoot && path.join(copilotRoot, 'platforms', 'copilot'), 'plugin');
  add(copilotRoot, 'plugin');

  for (const { p, label } of candidates) {
    const cfg = shared.readJsonSafe(p);
    const servers = cfg && cfg.mcpServers;
    if (!servers || typeof servers !== 'object') continue;
    const key = Object.keys(servers).find((k) => /catalyst/i.test(k));
    if (key) {
      return { found: true, source: label, dc: dcLabelFromUrl(servers[key] && servers[key].url) };
    }
  }
  return { found: false };
}

function mcpLines(mcp) {
  if (mcp.found) {
    return [
      `MCP: the zcatalyst server is configured (data center: ${mcp.dc}, via ${mcp.source} .mcp.json). The plugin starts on IN. If MCP calls fail with region/auth errors, disable zcatalyst and add a differently named server for the account DC. This hook does NOT verify live MCP connectivity or authentication: before the first MCP resource operation confirm the ZohoMCP_* meta-tools (ZohoMCP_getSchema, ZohoMCP_executeTool, ZohoMCP_listTools, ZohoMCP_getFeatures) are present in the tool list — that is the connectivity signal; the CatalystbyZoho_* names are tool_name values passed to ZohoMCP_executeTool, never visible tools. Expect a one-time authentication on the first call.`,
    ];
  }
  return [
    'MCP: no zcatalyst server was found in the .mcp.json files this hook can see (project or plugin). This is NOT authoritative — it may be configured in global/user settings. Before any MCP resource operation, confirm the ZohoMCP_* meta-tools (ZohoMCP_getSchema, ZohoMCP_executeTool, ZohoMCP_listTools, ZohoMCP_getFeatures) are present in the tool list — that is the connectivity signal; the CatalystbyZoho_* names are tool_name values passed to ZohoMCP_executeTool, never visible tools. If the meta-tools are absent, guide the user through MCP setup (catalyst-zoho-mcp skill). Authentication is established lazily on the first MCP call.',
  ];
}

try {
  shared.runSessionHook({
    issueKey: 'agent',
    searchDirs: (hookInput) => [
      hookInput && hookInput.cwd,
      process.env.COPILOT_PROJECT_DIR,
      process.env.CLAUDE_PROJECT_DIR,
      process.cwd(),
    ],
    findCatalystMcp,
    mcpLines,
    emit(result) {
      const additionalContext = result.lines.join('\n');
      process.stdout.write(JSON.stringify({
        systemMessage: shared.bannerWithNotes(result),
        additionalContext,
        hookSpecificOutput: {
          hookEventName: 'SessionStart',
          additionalContext,
        },
      }));
    },
  });
} catch (e) {
  // never let a hook error disrupt session startup
}
process.exit(0);
