#!/usr/bin/env node
// Generates the MCP configs (platforms/claude/.mcp.json for Claude Code: one server driven by
// userConfig; platforms/cursor/.mcp.json: one server driven by ${DC_DOMAIN:-in} ;
// platforms/copilot: one server driven by the DC_DOMAIN environment variable; platforms/codex: one
// plugin-template server) and verifies the DC URLs in dc-switching.md and zoho-mcp.md match them.
// Usage: node tools/gen-mcp.js [--check]
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const check = process.argv.includes('--check');

// IN first: the first server is the documented default.
const DCS = [
  ['IN', 'in'],
  ['US', 'com'],
  ['EU', 'eu'],
  ['AU', 'com.au'],
  ['CA', 'ca'],
  ['SA', 'sa'],
  ['JP', 'jp'],
  ['UAE', 'ae'],
];

const url = (tld) => `https://zcatalyst.zohomcp.${tld}/mcp/message`;

// Claude Code substitutes ${user_config.KEY} in MCP server config, so it gets one
// server whose host follows the plugin's `dc_domain` option (default IN). Antigravity
// does the same with a `variables` entry; Cursor gets one server whose host is ${DC_DOMAIN:-in}; Codex gets one plugin-template server; Copilot reads ${DC_DOMAIN} from the environment.
// Codex: one OpenAI plugin-template server. Codex cannot expand variables in `url`, so the
// user supplies the real endpoint at activation; it must match one urlTemplate. `dc` covers
// the single-label TLDs and `cc` covers com.au. `url` is only an illustrative example. The file
// carries no `$schema`: the Codex package is declared through .codex-plugin/plugin.json, which is
// not an Agent Plugins 1.0 manifest either. `http_headers` identifies the client to Zoho MCP.
const codex = JSON.stringify(
  {
    mcpServers: {
      zcatalyst: {
        type: 'streamable-http',
        url: url('in'),
        extensions: {
          'com.openai': {
            urlTemplates: ['https://zcatalyst.zohomcp.{dc}/mcp/message', 'https://zcatalyst.zohomcp.com.{cc}/mcp/message'],
            templateHelpUrls: {
              serverUrlGuide:
                'https://github.com/catalystbyzoho/agent-skills/blob/main/skills/catalyst-zoho-mcp/references/dc-switching.md',
            },
            auth: { type: 'oauth', client: { mode: 'dcr' } },
          },
        },
        http_headers: { 'X-ZMCP-Client': 'codex' },
      },
    },
  },
  null,
  2
) + '\n';

const single = JSON.stringify(
  {
    mcpServers: {
      zcatalyst: {
        type: 'streamable-http',
        url: url('${user_config.dc_domain}'),
      },
    },
  },
  null,
  2
) + '\n';

// Antigravity: one server whose host comes from the DC_DOMAIN variable, which agy prompts for in
// /plugin when the plugin is enabled. Variables have no default and are not read from the OS
// environment.
const antigravity = JSON.stringify(
  {
    mcpServers: {
      zcatalyst: {
        serverUrl: url('${DC_DOMAIN}'),
        variables: [
          {
            name: 'DC_DOMAIN',
            title: 'Catalyst data center domain',
            description: DCS.map(([dc, tld]) => `${tld} (${dc})`).join(', ') + '. Enter the domain for your account data center, for example in.',
          },
        ],
      },
    },
  },
  null,
  2
) + '\n';

// Copilot CLI expands ${VAR} in an MCP url from the environment, but has no prompt and no default for
// a host: `${VAR:-in}` is rejected with `mcpServers.zcatalyst.url: Invalid url` (verified on Copilot
// CLI 1.0.129), and the plugin manifest has no user-config block to prompt from. The host is
// `zcatalyst.zohomcp.${DC_DOMAIN}`, so DC_DOMAIN must be exported before Copilot starts. A user who
// wants a default overrides the server in ~/.copilot/mcp-config.json, where ${VAR:-default} is
// supported; see dc-switching.md.
const copilot = JSON.stringify(
  {
    mcpServers: {
      zcatalyst: {
        type: 'streamable-http',
        url: url('${DC_DOMAIN}'),
      },
    },
  },
  null,
  2
) + '\n';

// Cursor expands ${VAR} and ${VAR:-default} in plugin MCP urls. Unset DC_DOMAIN falls back to IN.
const cursor = JSON.stringify(
  {
    mcpServers: {
      zcatalyst: {
        type: 'streamable-http',
        url: url('${DC_DOMAIN:-in}'),
      },
    },
  },
  null,
  2
) + '\n';

const outputs = {
  'mcp_config.json': antigravity,
  // Antigravity loads rules only from rules/AGENTS.md; CATALYST.md stays the source.
  'rules/AGENTS.md': fs.readFileSync(path.join(root, 'CATALYST.md'), 'utf8'),
  'platforms/claude/.mcp.json': single,
  'platforms/codex/.mcp.json': codex,
  'platforms/cursor/.mcp.json': cursor,
  'platforms/copilot/.mcp.json': copilot,
};
let failed = false;

if (check) {
  for (const [file, expected] of Object.entries(outputs)) {
    const full = path.join(root, file);
    const actual = fs.existsSync(full) ? fs.readFileSync(full, 'utf8') : '';
    if (actual !== expected) {
      console.error(`out of sync: ${file} (run node tools/gen-mcp.js)`);
      failed = true;
    }
  }
  const claude = JSON.parse(fs.readFileSync(path.join(root, '.claude-plugin/plugin.json'), 'utf8'));
  const opt = claude.userConfig && claude.userConfig.dc_domain;
  const tlds = DCS.map(([, tld]) => tld);
  if (!opt || opt.default !== tlds[0]) {
    console.error('.claude-plugin/plugin.json userConfig.dc_domain must exist and default to the IN domain');
    failed = true;
  }
  for (const tld of tlds) {
    if (!opt || !opt.description.includes(`${tld} (`)) {
      console.error(`userConfig.dc_domain description does not list the ${tld} domain`);
      failed = true;
    }
  }
  const doc = fs.readFileSync(path.join(root, 'skills/catalyst-zoho-mcp/references/dc-switching.md'), 'utf8');
  for (const [dc, tld] of DCS) {
    if (!doc.includes(`| ${dc} |`) || !doc.includes(`\`${url(tld)}\``)) {
      console.error(`dc-switching.md is missing or has a wrong URL for ${dc}`);
      failed = true;
    }
  }
  // The docs list DCs in the docs-site order (not IN first); a swapped row must fail.
  const DOC_ORDER = ['US', 'EU', 'IN', 'AU', 'CA', 'SA', 'JP', 'UAE'];
  const zohoMcp = fs.readFileSync(path.join(root, 'skills/catalyst-zoho-mcp/references/zoho-mcp.md'), 'utf8');
  for (const [label, text] of [['dc-switching.md', doc], ['zoho-mcp.md', zohoMcp]]) {
    const rows = text.split('\n').map((l) => l.trim()).map((l) => /^\| (IN|US|EU|AU|CA|SA|JP|UAE) \|/.exec(l)).filter(Boolean).map((m) => m[1]);
    if (rows.join(',') !== DOC_ORDER.join(',')) {
      console.error(`${label} DC table rows must be ${DOC_ORDER.join(', ')} (found ${rows.join(', ') || 'none'})`);
      failed = true;
    }
    for (const [dc, tld] of DCS) {
      const row = text.split('\n').map((l) => l.trim()).find((l) => l.startsWith(`| ${dc} |`));
      if (!row || !row.includes(`\`${url(tld)}\``)) {
        console.error(`${label}: the ${dc} row has a missing or wrong URL`);
        failed = true;
      }
    }
  }
  const agProbe = JSON.parse(fs.readFileSync(path.join(root, '.antigravity-plugin/plugin.json'), 'utf8'));
  if (agProbe.name !== 'catalyst-by-zoho') {
    console.error('.antigravity-plugin/plugin.json name must be catalyst-by-zoho');
    failed = true;
  }
  const cursorPlugin = JSON.parse(fs.readFileSync(path.join(root, '.cursor-plugin/plugin.json'), 'utf8'));
  const cursorVar = cursorPlugin.variables && cursorPlugin.variables.properties && cursorPlugin.variables.properties.DC_DOMAIN;
  if (!cursorVar || cursorVar.default !== tlds[0]) {
    console.error('.cursor-plugin/plugin.json variables.DC_DOMAIN must exist and default to the IN domain');
    failed = true;
  }
  for (const tld of tlds) {
    if (!cursorVar || !Array.isArray(cursorVar.enum) || !cursorVar.enum.includes(tld)) {
      console.error(`variables.DC_DOMAIN enum does not list the ${tld} domain`);
      failed = true;
    }
  }
  const marketplaceFiles = [
    '.claude-plugin/marketplace.json',
    '.cursor-plugin/marketplace.json',
    '.agents/plugins/marketplace.json',
    '.github/plugin/marketplace.json',
  ];
  const pluginFiles = ['.antigravity-plugin/plugin.json', '.claude-plugin/plugin.json', '.codex-plugin/plugin.json', '.cursor-plugin/plugin.json', '.github/plugin/plugin.json'];
  const source = JSON.parse(fs.readFileSync(path.join(root, 'manifest.source.json'), 'utf8'));
  for (const f of marketplaceFiles) {
    const m = JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
    const names = [m.name, ...(m.plugins || []).map((p) => p.name)];
    if (names.some((n) => n !== source.name)) {
      console.error(`${f}: marketplace and plugin names must all be "${source.name}" (found ${names.join(', ')})`);
      failed = true;
    }
  }
  for (const f of pluginFiles) {
    const m = JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
    if (m.name !== source.name) {
      console.error(`${f}: name must be "${source.name}" (found ${m.name})`);
      failed = true;
    }
  }
  if (failed) process.exit(1);
  console.log('MCP files, Claude userConfig, dc-switching.md, and skill in sync');
} else {
  for (const [file, content] of Object.entries(outputs)) {
    fs.writeFileSync(path.join(root, file), content);
  }
  console.log('updated ' + Object.keys(outputs).join(', '));
}
