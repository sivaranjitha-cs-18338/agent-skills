#!/usr/bin/env node
// Generates the MCP configs (platforms/claude/.mcp.json for Claude Code: one server driven by
// userConfig; platforms/<tool>/.mcp.json: one server per Catalyst data center) and
// verifies the DC URLs in dc-switching.md, the Codex switch-dc script and the
// catalyst-switch-dc skill match it.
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
// server whose host follows the plugin's `dc_domain` option (default IN). The other
// tools do not expand variables in `url`, so each gets one literal server per DC.
const multi = JSON.stringify(
  {
    mcpServers: Object.fromEntries(
      DCS.map(([dc, tld]) => [`catalyst-${dc.toLowerCase()}`, { type: 'streamable-http', url: url(tld) }])
    ),
  },
  null,
  2
) + '\n';

// Codex: identify the client, and ship only the default DC (IN) enabled.
const codex = JSON.stringify(
  {
    mcpServers: Object.fromEntries(
      DCS.map(([dc, tld], i) => [
        `catalyst-${dc.toLowerCase()}`,
        {
          type: 'streamable-http',
          url: url(tld),
          http_headers: { 'X-ZMCP-Client': 'codex' },
          ...(i === 0 ? {} : { enabled: false }),
        },
      ])
    ),
  },
  null,
  2
) + '\n';

const single = JSON.stringify(
  {
    mcpServers: {
      'catalyst-by-zoho': {
        type: 'streamable-http',
        url: url('${user_config.dc_domain}'),
      },
    },
  },
  null,
  2
) + '\n';

const outputs = {
  'platforms/claude/.mcp.json': single,
  'platforms/codex/.mcp.json': codex,
  'platforms/cursor/.mcp.json': multi,
  'platforms/copilot/.mcp.json': multi,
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
  const codexUrls = require(path.join(root, 'platforms/codex/scripts/switch-dc.js')).DC_URLS;
  const skill = fs.readFileSync(path.join(root, 'skills/catalyst-switch-dc/SKILL.md'), 'utf8');
  for (const [dc, tld] of DCS) {
    if (codexUrls[dc] !== url(tld)) {
      console.error(`platforms/codex/scripts/switch-dc.js has a missing or wrong URL for ${dc}`);
      failed = true;
    }
    if (!skill.includes(`| ${dc} |`) || !skill.includes(`\`${url(tld)}\``)) {
      console.error(`skills/catalyst-switch-dc/SKILL.md is missing or has a wrong URL for ${dc}`);
      failed = true;
    }
  }
  if (Object.keys(codexUrls).length !== DCS.length) {
    console.error('platforms/codex/scripts/switch-dc.js has a different number of DCs');
    failed = true;
  }
  if (failed) process.exit(1);
  console.log('MCP files, Claude userConfig, dc-switching.md, Codex script and skill in sync');
} else {
  for (const [file, content] of Object.entries(outputs)) {
    fs.writeFileSync(path.join(root, file), content);
  }
  console.log('updated ' + Object.keys(outputs).join(', '));
}
