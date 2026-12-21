#!/usr/bin/env node
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const {
  DC_URLS,
  PLUGIN_NAME,
  SERVER_TO_DC,
  atomicWriteWithBackup,
  effectiveState,
  readDcPolicies,
  updateConfig,
  updateDcPolicy,
} = require('./dc-policy');

function usage() {
  return [
    'Usage:',
    '  node switch-dc.js <US|EU|IN|AU|CA|SA|JP|UAE> [options]',
    '  node switch-dc.js --status [options]',
    '',
    'Options:',
    '  --plugin-id <id>  Override automatic installed-plugin discovery',
    '  --config <path>    Override the Codex config path (for testing)',
    '  --dry-run          Show the proposed Catalyst policy without writing it',
  ].join('\n');
}

function resolvePluginId(explicitPluginId) {
  if (explicitPluginId) return explicitPluginId;

  let output;
  try {
    output = execFileSync('codex', ['plugin', 'list', '--json'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 15000,
    });
  } catch (error) {
    throw new Error(`Could not list installed Codex plugins. Re-run with --plugin-id <id>. ${error.message}`);
  }

  let parsed;
  try {
    parsed = JSON.parse(output);
  } catch (_) {
    throw new Error('Codex returned invalid JSON while listing installed plugins. Re-run with --plugin-id <id>.');
  }

  const matches = (Array.isArray(parsed.installed) ? parsed.installed : [])
    .filter((entry) => entry && entry.installed && entry.enabled && entry.name === PLUGIN_NAME)
    .map((entry) => entry.pluginId)
    .filter(Boolean);

  if (matches.length === 0) {
    throw new Error(`No enabled ${PLUGIN_NAME} plugin installation was found. Install/enable it, or pass --plugin-id <id>.`);
  }
  if (matches.length > 1) {
    throw new Error(`Multiple enabled ${PLUGIN_NAME} installations were found: ${matches.join(', ')}. Pass --plugin-id <id>.`);
  }
  return matches[0];
}

function defaultConfigPath() {
  const codexHome = process.env.CODEX_HOME || path.join(os.homedir(), '.codex');
  return path.join(codexHome, 'config.toml');
}

function parseArgs(argv) {
  const options = { dryRun: false, status: false };
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--dry-run') options.dryRun = true;
    else if (arg === '--status') options.status = true;
    else if (arg === '--plugin-id' || arg === '--config') {
      if (!argv[i + 1]) throw new Error(`${arg} requires a value.`);
      options[arg === '--plugin-id' ? 'pluginId' : 'configPath'] = argv[++i];
    } else if (arg === '--help' || arg === '-h') options.help = true;
    else if (arg.startsWith('-')) throw new Error(`Unknown option: ${arg}`);
    else positional.push(arg);
  }
  if (positional.length > 1) throw new Error('Provide exactly one data-center code.');
  options.dc = positional[0] && positional[0].toUpperCase();
  return options;
}

function main(argv = process.argv.slice(2)) {
  const options = parseArgs(argv);
  if (options.help) {
    process.stdout.write(`${usage()}\n`);
    return 0;
  }

  const configPath = path.resolve(options.configPath || defaultConfigPath());

  if (options.status) {
    const configText = fs.existsSync(configPath) ? fs.readFileSync(configPath, 'utf8') : '';
    const effective = effectiveState(configText);
    const policies = readDcPolicies(configText).filter((policy) =>
      options.pluginId ? policy.pluginId === options.pluginId : policy.pluginId.startsWith(`${PLUGIN_NAME}@`)
    );
    process.stdout.write(
      JSON.stringify(
        { configPath, state: effective.state, dc: effective.dc || null, enabled: effective.enabled, policies },
        null,
        2
      ) + '\n'
    );
    return effective.state === 'valid' ? 0 : 2;
  }

  if (!options.dc) throw new Error(`A data-center code is required.\n\n${usage()}`);
  if (!DC_URLS[options.dc]) {
    throw new Error(`Unsupported Catalyst data center "${options.dc}". Choose: ${Object.keys(DC_URLS).join(', ')}.`);
  }
  const pluginId = resolvePluginId(options.pluginId);

  const apply = (text) => {
    const updated = updateDcPolicy(text, pluginId, options.dc);
    // Every enabled installation counts: switching one must not leave another on a different DC.
    const after = effectiveState(updated);
    if (after.state === 'valid' && after.dc !== options.dc) {
      throw new Error(
        `Refusing to switch: ${pluginId} would be set to ${options.dc}, but the active Catalyst data center would remain ${after.dc}. ` +
          'Enable this installation (or disable the one that is active), then run this again.'
      );
    }
    if (after.state !== 'valid') {
      const others = after.enabled.map((entry) => `${entry.pluginId}/${entry.dc}`).join(', ');
      throw new Error(
        `Refusing to switch: after this change more than one Catalyst data center would stay enabled (${others}). ` +
          'Switch each enabled installation to the same DC, or disable the stale installation, then run this again.'
      );
    }
    return updated;
  };

  if (options.dryRun) {
    const configText = fs.existsSync(configPath) ? fs.readFileSync(configPath, 'utf8') : '';
    const updated = apply(configText);
    const lines = readDcPolicies(updated)
      .filter((policy) => policy.pluginId === pluginId)
      .map((policy) => `  ${policy.server}: enabled = ${policy.enabled}`);
    process.stdout.write(
      [`Dry run: ${configPath} would set for ${pluginId}:`, ...lines, 'Nothing was written.'].join('\n') + '\n'
    );
    return 0;
  }

  updateConfig(configPath, apply);
  process.stdout.write(
    [
      `Catalyst MCP data center set to ${options.dc}.`,
      `Endpoint: ${DC_URLS[options.dc]}`,
      `Codex config: ${configPath}`,
      'Restart Codex now. Do not run Catalyst MCP operations in this session; the old MCP connection remains active until restart.',
      'After restart, complete OAuth for the selected regional endpoint.',
    ].join('\n') + '\n'
  );
  return 0;
}

if (require.main === module) {
  try {
    process.exitCode = main();
  } catch (error) {
    process.stderr.write(`Error: ${error.message}\n`);
    process.exitCode = 1;
  }
}

module.exports = {
  DC_URLS,
  SERVER_TO_DC,
  atomicWriteWithBackup,
  effectiveState,
  parseArgs,
  readDcPolicies,
  resolvePluginId,
  updateDcPolicy,
};
