'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { execFileSync } = require('node:child_process');

const {
  DC_URLS,
  atomicWriteWithBackup,
  effectiveState,
  readDcPolicies,
  updateConfig,
  updateDcPolicy,
} = require('./dc-policy');
const { findCodexDcSelection } = require('../hooks/catalyst-context');

const PLUGIN_ID = 'catalyst-by-zoho@test-marketplace';
const PLUGIN_ROOT = path.resolve(__dirname, '..');
const REPOSITORY_ROOT = path.resolve(PLUGIN_ROOT, '..', '..');

function hasCodexCli() {
  try {
    execFileSync('codex', ['--version'], { stdio: 'ignore', timeout: 10000 });
    return true;
  } catch (_) {
    return false;
  }
}

test('plugin manifest points to the shared regional MCP definitions', () => {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(REPOSITORY_ROOT, '.codex-plugin', 'plugin.json'), 'utf8')
  );
  const definitions = JSON.parse(
    fs.readFileSync(path.join(REPOSITORY_ROOT, 'platforms', 'codex', '.mcp.json'), 'utf8')
  ).mcpServers;

  assert.equal(manifest.mcpServers, './platforms/codex/.mcp.json');
  assert.equal(Object.hasOwn(manifest, 'apps'), false);
  assert.equal(fs.existsSync(path.join(REPOSITORY_ROOT, '.app.json')), false);
  assert.deepEqual(
    Object.keys(definitions).sort(),
    Object.keys(DC_URLS).map((dc) => `zcatalyst-${dc.toLowerCase()}`).sort()
  );
  for (const [server, definition] of Object.entries(definitions)) {
    const dc = server.replace('zcatalyst-', '').toUpperCase();
    assert.equal(definition.url, DC_URLS[dc]);
  }
});

test('creates policy for every DC and enables exactly the selected one', () => {
  const updated = updateDcPolicy('', PLUGIN_ID, 'IN');
  const policies = readDcPolicies(updated);

  assert.equal(policies.length, Object.keys(DC_URLS).length);
  assert.deepEqual(
    policies.filter((policy) => policy.enabled).map((policy) => policy.dc),
    ['IN']
  );
});

test('switches DC while preserving unrelated settings and server policy', () => {
  const original = [
    'model = "gpt-5"',
    '',
    `[plugins."${PLUGIN_ID}".mcp_servers."zcatalyst-in"]`,
    'enabled = true',
    'default_tools_approval_mode = "prompt"',
    '',
    '[projects."/tmp/example"]',
    'trust_level = "trusted"',
    '',
  ].join('\n');

  const updated = updateDcPolicy(original, PLUGIN_ID, 'EU');
  const policies = readDcPolicies(updated);

  assert.match(updated, /model = "gpt-5"/);
  assert.match(updated, /default_tools_approval_mode = "prompt"/);
  assert.match(updated, /trust_level = "trusted"/);
  assert.deepEqual(
    policies.filter((policy) => policy.enabled).map((policy) => policy.dc),
    ['EU']
  );
});

test('supports bare regional server keys in existing Codex policy', () => {
  const original = [
    `[plugins."${PLUGIN_ID}".mcp_servers.zcatalyst-us]`,
    'enabled = true',
    '',
  ].join('\n');

  const updated = updateDcPolicy(original, PLUGIN_ID, 'JP');
  const policies = readDcPolicies(updated);

  assert.deepEqual(
    policies.filter((policy) => policy.enabled).map((policy) => policy.dc),
    ['JP']
  );
});

test('rejects unsupported data centers', () => {
  assert.throws(
    () => updateDcPolicy('', PLUGIN_ID, 'UK'),
    /Unsupported Catalyst data center/
  );
});

test('rejects duplicate regional policy tables', () => {
  const duplicate = [
    `[plugins."${PLUGIN_ID}".mcp_servers.zcatalyst-us]`,
    'enabled = true',
    '',
    `[plugins."${PLUGIN_ID}".mcp_servers."zcatalyst-us"]`,
    'enabled = false',
    '',
  ].join('\n');

  assert.throws(
    () => updateDcPolicy(duplicate, PLUGIN_ID, 'US'),
    /not valid TOML/
  );
});

test('writes atomically and keeps a backup', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'catalyst-dc-test-'));
  const configPath = path.join(dir, 'config.toml');
  try {
    fs.writeFileSync(configPath, 'model = "before"\n', { mode: 0o600 });
    atomicWriteWithBackup(configPath, 'model = "after"\n');

    assert.equal(fs.readFileSync(configPath, 'utf8'), 'model = "after"\n');
    assert.equal(
      fs.readFileSync(`${configPath}.catalyst-dc.bak`, 'utf8'),
      'model = "before"\n'
    );
    assert.equal(fs.existsSync(`${configPath}.catalyst-dc.lock`), false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('session hook resolves exactly one enabled regional policy', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'catalyst-dc-hook-test-'));
  const previousCodexHome = process.env.CODEX_HOME;
  try {
    process.env.CODEX_HOME = dir;
    const config = updateDcPolicy('', PLUGIN_ID, 'CA');
    fs.writeFileSync(path.join(dir, 'config.toml'), config);

    const selection = findCodexDcSelection();
    assert.equal(selection.state, 'valid');
    assert.equal(selection.dc, 'CA');
    assert.equal(selection.url, DC_URLS.CA);
  } finally {
    if (previousCodexHome === undefined) delete process.env.CODEX_HOME;
    else process.env.CODEX_HOME = previousCodexHome;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('session hook rejects enabled regions across multiple plugin installations', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'catalyst-dc-hook-test-'));
  const previousCodexHome = process.env.CODEX_HOME;
  try {
    process.env.CODEX_HOME = dir;
    let config = updateDcPolicy('', PLUGIN_ID, 'US');
    config = updateDcPolicy(config, 'catalyst-by-zoho@another-marketplace', 'EU');
    fs.writeFileSync(path.join(dir, 'config.toml'), config);

    const selection = findCodexDcSelection();
    assert.equal(selection.state, 'ambiguous');
    assert.equal(selection.enabled.length, 2);
  } finally {
    if (previousCodexHome === undefined) delete process.env.CODEX_HOME;
    else process.env.CODEX_HOME = previousCodexHome;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Codex installs the plugin with bundled regional MCP definitions', {
  skip: !hasCodexCli(),
  timeout: 30000,
}, () => {
  const codexHome = fs.mkdtempSync(path.join(os.tmpdir(), 'catalyst-codex-plugin-test-'));
  const env = { ...process.env, CODEX_HOME: codexHome };
  try {
    execFileSync('codex', ['plugin', 'marketplace', 'add', REPOSITORY_ROOT, '--json'], {
      env,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 15000,
    });
    const installed = JSON.parse(
      execFileSync(
        'codex',
        ['plugin', 'add', 'catalyst-by-zoho@catalyst-by-zoho', '--json'],
        {
          env,
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'pipe'],
          timeout: 15000,
        }
      )
    );
    assert.equal(installed.name, 'catalyst-by-zoho');
    assert.equal(installed.pluginId, 'catalyst-by-zoho@catalyst-by-zoho');

    const switchOutput = execFileSync(
      process.execPath,
      [path.join(installed.installedPath, 'platforms', 'codex', 'scripts', 'switch-dc.js'), 'IN'],
      {
        env,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
        timeout: 15000,
      }
    );
    assert.match(switchOutput, /data center set to IN/);

    const policies = readDcPolicies(
      fs.readFileSync(path.join(codexHome, 'config.toml'), 'utf8')
    ).filter((policy) => policy.pluginId === installed.pluginId);
    assert.deepEqual(
      policies.filter((policy) => policy.enabled).map((policy) => policy.dc),
      ['IN']
    );

    // Parsing the plugin list again verifies that Codex accepts the generated
    // plugin-scoped TOML policy, not just that our own reader accepts it.
    execFileSync('codex', ['plugin', 'list', '--json'], {
      env,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 15000,
    });
  } finally {
    fs.rmSync(codexHome, { recursive: true, force: true });
  }
});

test('fresh install with no config uses the bundled default (IN)', () => {
  const state = effectiveState('');
  assert.equal(state.state, 'valid');
  assert.equal(state.dc, 'IN');
});

test('partial policy keeps the bundled default for unlisted servers', () => {
  const partial = [`[plugins."${PLUGIN_ID}".mcp_servers.zcatalyst-eu]`, 'enabled = true', ''].join('\n');
  const state = effectiveState(partial);
  assert.equal(state.state, 'ambiguous');
  assert.deepEqual(state.enabled.map((e) => e.dc).sort(), ['EU', 'IN']);
});

test('full policy selecting one DC is valid', () => {
  const state = effectiveState(updateDcPolicy('', PLUGIN_ID, 'EU'));
  assert.equal(state.state, 'valid');
  assert.equal(state.dc, 'EU');
});

test('edits single-quoted tables and quoted enabled keys', () => {
  const original = [
    "[plugins.'" + PLUGIN_ID + "'.mcp_servers.'zcatalyst-us']",
    '"enabled" = true # keep',
    '',
  ].join('\n');
  const updated = updateDcPolicy(original, PLUGIN_ID, 'JP');
  assert.deepEqual(
    readDcPolicies(updated).filter((p) => p.enabled).map((p) => p.dc),
    ['JP']
  );
  assert.equal(readDcPolicies(updated).length, 8);
});

test('refuses to edit invalid TOML', () => {
  assert.throws(() => updateDcPolicy('model = ', PLUGIN_ID, 'IN'), /not valid TOML/);
});

test('refuses to overwrite a config that changed while it was being updated', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'catalyst-dc-race-'));
  const configPath = path.join(dir, 'config.toml');
  try {
    fs.writeFileSync(configPath, 'model = "before"\n');
    assert.throws(
      () =>
        updateConfig(configPath, (text) => {
          fs.writeFileSync(configPath, 'model = "edited elsewhere"\n');
          return `${text}# managed\n`;
        }),
      /changed while it was being updated/
    );
    assert.equal(fs.readFileSync(configPath, 'utf8'), 'model = "edited elsewhere"\n');
    assert.equal(fs.existsSync(`${configPath}.catalyst-dc.lock`), false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('--dry-run prints only the Catalyst policy, not other settings', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'catalyst-dc-dry-'));
  const configPath = path.join(dir, 'config.toml');
  try {
    fs.writeFileSync(configPath, 'api_key = "super-secret"\n');
    const out = execFileSync(
      process.execPath,
      [path.join(__dirname, 'switch-dc.js'), 'EU', '--plugin-id', PLUGIN_ID, '--config', configPath, '--dry-run'],
      { encoding: 'utf8' }
    );
    assert.doesNotMatch(out, /super-secret/);
    assert.match(out, /catalyst-eu: enabled = true/);
    assert.equal(fs.readFileSync(configPath, 'utf8'), 'api_key = "super-secret"\n');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('refuses a switch that leaves another installation on a different DC', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'catalyst-dc-multi-'));
  const configPath = path.join(dir, 'config.toml');
  const original = [
    '[plugins."catalyst-by-zoho@a"]',
    'enabled = true',
    '[plugins."catalyst-by-zoho@b"]',
    'enabled = true',
    '',
  ].join('\n');
  try {
    fs.writeFileSync(configPath, original);
    assert.throws(
      () =>
        execFileSync(
          process.execPath,
          [path.join(__dirname, 'switch-dc.js'), 'EU', '--plugin-id', 'catalyst-by-zoho@a', '--config', configPath],
          { encoding: 'utf8', stdio: 'pipe' }
        ),
      /more than one Catalyst data center/
    );
    assert.equal(fs.readFileSync(configPath, 'utf8'), original);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('config:list parsing keeps paths that contain spaces', () => {
  const { parseConfigBins } = require('../hooks/catalyst-context');
  const bins = parseConfigBins('node20.bin=C:\\Program Files\\nodejs\\node.exe\njava17.bin=\n');
  assert.deepEqual(bins, { node20: 'C:\\Program Files\\nodejs\\node.exe' });
});

test('explicitly disabled installations do not fall back to the bundled default', () => {
  const dp = require('./dc-policy.js');
  const state = dp.effectiveState('[plugins."catalyst-by-zoho@x"]\nenabled = false\n');
  assert.equal(state.state, 'missing');
});

test('TOML parse errors do not echo configuration contents', () => {
  const dp = require('./dc-policy.js');
  assert.throws(() => dp.effectiveState('api_key = "SECRET123"\nbad = = 1\n'), (e) => !e.message.includes('SECRET123'));
});

test('refuses to report success when the requested installation is disabled and another stays active', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'catalyst-dc-disabled-'));
  const configPath = path.join(dir, 'config.toml');
  const original = ['[plugins."catalyst-by-zoho@a"]', 'enabled = true', '[plugins."catalyst-by-zoho@b"]', 'enabled = false', ''].join('\n');
  try {
    fs.writeFileSync(configPath, original);
    assert.throws(
      () =>
        execFileSync(
          process.execPath,
          [path.join(__dirname, 'switch-dc.js'), 'EU', '--plugin-id', 'catalyst-by-zoho@b', '--config', configPath],
          { encoding: 'utf8', stdio: 'pipe' }
        ),
      /remain/
    );
    assert.equal(fs.readFileSync(configPath, 'utf8'), original);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
