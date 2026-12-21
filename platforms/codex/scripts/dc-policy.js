'use strict';

// Shared Codex data-center policy logic. The session hook and switch-dc.js both
// use it, so they cannot disagree about which Catalyst server is enabled.
//
// Codex keeps the plugin's bundled .mcp.json defaults and overlays user policy
// from config.toml ([plugins."<id>".mcp_servers.<server>] enabled = ...).
// The effective state is the bundled default plus those overrides.

const fs = require('fs');
const path = require('path');
const { isDeepStrictEqual } = require('util');
const { parse } = require('./vendor/smol-toml.cjs');

const PLUGIN_NAME = 'catalyst-by-zoho';
const BUNDLED_MCP_PATH = path.resolve(__dirname, '..', '.mcp.json');
const DEFAULT_DC = 'IN';

const DC_URLS = Object.freeze({
  US: 'https://zcatalyst.zohomcp.com/mcp/message',
  EU: 'https://zcatalyst.zohomcp.eu/mcp/message',
  IN: 'https://zcatalyst.zohomcp.in/mcp/message',
  AU: 'https://zcatalyst.zohomcp.com.au/mcp/message',
  CA: 'https://zcatalyst.zohomcp.ca/mcp/message',
  SA: 'https://zcatalyst.zohomcp.sa/mcp/message',
  JP: 'https://zcatalyst.zohomcp.jp/mcp/message',
  UAE: 'https://zcatalyst.zohomcp.ae/mcp/message',
});

const SERVER_TO_DC = Object.freeze(
  Object.fromEntries(Object.keys(DC_URLS).map((dc) => [`zcatalyst-${dc.toLowerCase()}`, dc]))
);
const SERVERS = Object.keys(SERVER_TO_DC);

function parseToml(text, what) {
  try {
    return parse(text);
  } catch (error) {
    // The parser's message quotes neighbouring source lines, which may hold secrets: keep only its first line.
    const where = [error.line && `line ${error.line}`, error.column && `column ${error.column}`].filter(Boolean).join(', ');
    const reason = String(error.message || '').split('\n')[0];
    throw new Error(`${what} is not valid TOML: ${reason}${where ? ` (${where})` : ''}`);
  }
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) && Object.getPrototypeOf(value) !== Date.prototype;
}

function tomlBasicString(value) {
  return JSON.stringify(String(value));
}

// ---------------------------------------------------------------------------
// Effective state
// ---------------------------------------------------------------------------

function bundledDefaults(mcpPath = BUNDLED_MCP_PATH) {
  const defaults = Object.fromEntries(SERVERS.map((server) => [server, SERVER_TO_DC[server] === DEFAULT_DC]));
  try {
    const servers = JSON.parse(fs.readFileSync(mcpPath, 'utf8')).mcpServers || {};
    for (const server of SERVERS) {
      if (servers[server]) defaults[server] = servers[server].enabled !== false;
    }
  } catch (_) {
    // Fall back to the documented default: only IN enabled.
  }
  return defaults;
}

// Installations of this plugin that Codex has not disabled. A plugin that
// only has MCP policy tables (no [plugins."<id>"] entry) still counts.
function activeInstallations(config) {
  const plugins = isObject(config.plugins) ? config.plugins : {};
  return Object.keys(plugins).filter(
    (id) => id.startsWith(`${PLUGIN_NAME}@`) && isObject(plugins[id]) && plugins[id].enabled !== false
  );
}

function overridesFor(config, pluginId) {
  const mcp = config.plugins && config.plugins[pluginId] && config.plugins[pluginId].mcp_servers;
  const result = {};
  if (!isObject(mcp)) return result;
  for (const server of SERVERS) {
    if (isObject(mcp[server]) && typeof mcp[server].enabled === 'boolean') result[server] = mcp[server].enabled;
  }
  return result;
}

function readDcPolicies(configText) {
  const config = configText ? parseToml(configText, 'config.toml') : {};
  const policies = [];
  const plugins = isObject(config.plugins) ? config.plugins : {};
  for (const pluginId of Object.keys(plugins)) {
    const mcp = isObject(plugins[pluginId]) ? plugins[pluginId].mcp_servers : null;
    if (!isObject(mcp)) continue;
    for (const server of SERVERS) {
      if (!isObject(mcp[server])) continue;
      policies.push({
        pluginId,
        server,
        dc: SERVER_TO_DC[server],
        enabled: typeof mcp[server].enabled === 'boolean' ? mcp[server].enabled : null,
      });
    }
  }
  return policies;
}

// state: valid (exactly one data center enabled across all active installations),
// missing (none), ambiguous (more than one).
function effectiveState(configText, options = {}) {
  const config = configText ? parseToml(configText, 'config.toml') : {};
  const defaults = bundledDefaults(options.bundledPath);
  let installations = activeInstallations(config);
  // The bundled default applies only when no installation of this plugin is recorded;
  // installations that are all explicitly disabled leave no enabled data center.
  const recorded = Object.keys(isObject(config.plugins) ? config.plugins : {}).some((id) => id.startsWith(`${PLUGIN_NAME}@`));
  if (installations.length === 0 && !recorded) installations = [null];

  const enabled = [];
  for (const pluginId of installations) {
    const overrides = pluginId ? overridesFor(config, pluginId) : {};
    for (const server of SERVERS) {
      const on = server in overrides ? overrides[server] : defaults[server];
      if (on) enabled.push({ pluginId: pluginId || 'bundled-default', server, dc: SERVER_TO_DC[server] });
    }
  }

  const dcs = [...new Set(enabled.map((entry) => entry.dc))];
  const result = {
    state: dcs.length === 1 ? 'valid' : dcs.length === 0 ? 'missing' : 'ambiguous',
    enabled,
    pluginIds: installations.filter(Boolean),
  };
  if (result.state === 'valid') {
    result.dc = dcs[0];
    result.server = enabled[0].server;
    result.pluginId = enabled[0].pluginId;
    result.url = DC_URLS[dcs[0]];
  }
  return result;
}

// ---------------------------------------------------------------------------
// Editing config.toml. Only the enabled flag of the Catalyst server tables
// changes; the result is parsed again and refused if anything else differs.
// ---------------------------------------------------------------------------

// Key path of a table header such as [plugins.'a@b'."mcp_servers".zcatalyst-in],
// or null when the line is not a plain table header.
function headerPath(line) {
  const trimmed = line.trim();
  if (!trimmed.startsWith('[') || trimmed.startsWith('[[')) return null;
  const keys = [];
  let i = 1;
  for (;;) {
    while (trimmed[i] === ' ' || trimmed[i] === '\t') i++;
    let key = '';
    if (trimmed[i] === '"') {
      const start = i++;
      while (i < trimmed.length && trimmed[i] !== '"') i += trimmed[i] === '\\' ? 2 : 1;
      if (trimmed[i] !== '"') return null;
      try {
        key = JSON.parse(trimmed.slice(start, ++i));
      } catch (_) {
        return null;
      }
    } else if (trimmed[i] === "'") {
      const end = trimmed.indexOf("'", i + 1);
      if (end === -1) return null;
      key = trimmed.slice(i + 1, end);
      i = end + 1;
    } else {
      const bare = /^[A-Za-z0-9_-]+/.exec(trimmed.slice(i));
      if (!bare) return null;
      key = bare[0];
      i += key.length;
    }
    keys.push(key);
    while (trimmed[i] === ' ' || trimmed[i] === '\t') i++;
    if (trimmed[i] === '.') {
      i++;
      continue;
    }
    if (trimmed[i] !== ']') return null;
    i++;
    break;
  }
  const rest = trimmed.slice(i).trim();
  return rest === '' || rest.startsWith('#') ? keys : null;
}

function isHeaderLine(line) {
  return line.trim().startsWith('[');
}

function clonePlain(value) {
  if (Array.isArray(value)) return value.map(clonePlain);
  if (isObject(value)) return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, clonePlain(v)]));
  return value;
}

// The config without the Catalyst servers' enabled flags, for before/after comparison.
function withoutDcPolicy(config, pluginId) {
  const copy = clonePlain(config);
  const plugin = copy.plugins && copy.plugins[pluginId];
  const mcp = plugin && plugin.mcp_servers;
  if (isObject(mcp)) {
    for (const server of SERVERS) {
      if (!isObject(mcp[server])) continue;
      delete mcp[server].enabled;
      if (Object.keys(mcp[server]).length === 0) delete mcp[server];
    }
    if (Object.keys(mcp).length === 0) delete plugin.mcp_servers;
    if (Object.keys(plugin).length === 0) delete copy.plugins[pluginId];
    if (Object.keys(copy.plugins).length === 0) delete copy.plugins;
  }
  return copy;
}

function updateDcPolicy(configText, pluginId, selectedDc) {
  const dc = String(selectedDc || '').toUpperCase();
  if (!DC_URLS[dc]) {
    throw new Error(`Unsupported Catalyst data center "${selectedDc}". Choose: ${Object.keys(DC_URLS).join(', ')}.`);
  }
  if (!pluginId || typeof pluginId !== 'string') {
    throw new Error('A Codex plugin ID is required.');
  }

  const before = configText ? parseToml(configText, 'config.toml') : {};
  const newline = configText.includes('\r\n') ? '\r\n' : '\n';
  const lines = configText ? configText.replace(/\r\n/g, '\n').split('\n') : [];

  const found = new Map();
  lines.forEach((line, index) => {
    const keys = headerPath(line);
    if (!keys || keys.length !== 4) return;
    if (keys[0] !== 'plugins' || keys[1] !== pluginId || keys[2] !== 'mcp_servers' || !SERVER_TO_DC[keys[3]]) return;
    if (found.has(keys[3])) {
      throw new Error(`Duplicate Codex policy table for ${pluginId}/${keys[3]}; resolve it before switching DC.`);
    }
    let end = index + 1;
    while (end < lines.length && !isHeaderLine(lines[end])) end++;
    found.set(keys[3], { start: index, end });
  });

  // Work backwards so inserting an enabled key cannot invalidate later ranges.
  for (const [server, range] of [...found.entries()].sort((a, b) => b[1].start - a[1].start)) {
    const enabled = SERVER_TO_DC[server] === dc;
    let enabledLine = -1;
    for (let i = range.start + 1; i < range.end; i++) {
      if (/^\s*(?:enabled|"enabled"|'enabled')\s*=/.test(lines[i])) {
        if (enabledLine !== -1) {
          throw new Error(`Duplicate enabled keys in Codex policy table for ${pluginId}/${server}.`);
        }
        enabledLine = i;
      }
    }
    if (enabledLine === -1) {
      lines.splice(range.end, 0, `enabled = ${enabled}`);
    } else {
      const match = /^(\s*)(?:enabled|"enabled"|'enabled')\s*=\s*(?:true|false)\s*(#.*)?$/.exec(lines[enabledLine]);
      if (!match) {
        throw new Error(`Cannot safely edit the enabled value for ${pluginId}/${server}; set it by hand.`);
      }
      lines[enabledLine] = `${match[1]}enabled = ${enabled}${match[2] ? ` ${match[2]}` : ''}`;
    }
  }

  const missing = SERVERS.filter((server) => !found.has(server));
  if (missing.length > 0) {
    if (lines.length > 0 && lines[lines.length - 1] !== '') lines.push('');
    lines.push('# Catalyst by Zoho regional MCP selection (managed by catalyst-switch-dc).');
    for (const server of missing) {
      lines.push(
        `[plugins.${tomlBasicString(pluginId)}.mcp_servers.${tomlBasicString(server)}]`,
        `enabled = ${SERVER_TO_DC[server] === dc}`,
        ''
      );
    }
  }

  let result = lines.join('\n');
  if (result && !result.endsWith('\n')) result += '\n';
  result = result.replace(/\n/g, newline);

  let after;
  try {
    after = parseToml(result, 'the updated config.toml');
  } catch (error) {
    throw new Error(`Refusing to write: ${error.message}. Your config.toml uses a form this script cannot edit safely; set the Catalyst servers by hand.`);
  }
  const mcp = after.plugins && after.plugins[pluginId] && after.plugins[pluginId].mcp_servers;
  for (const server of SERVERS) {
    const actual = mcp && mcp[server] && mcp[server].enabled;
    if (actual !== (SERVER_TO_DC[server] === dc)) {
      throw new Error(`Refusing to write: ${pluginId}/${server} would not end up as expected. Set the Catalyst servers by hand.`);
    }
  }
  if (!isDeepStrictEqual(withoutDcPolicy(before, pluginId), withoutDcPolicy(after, pluginId))) {
    throw new Error('Refusing to write: the edit would change settings other than the Catalyst data center.');
  }
  return result;
}

// ---------------------------------------------------------------------------
// File update: lock first, read under the lock, and refuse to replace a file
// that changed while the new content was being computed.
// ---------------------------------------------------------------------------

function updateConfig(configPath, transform) {
  const dir = path.dirname(configPath);
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });

  const lockPath = `${configPath}.catalyst-dc.lock`;
  let lockFd;
  try {
    lockFd = fs.openSync(lockPath, 'wx', 0o600);
    fs.writeFileSync(lockFd, `${process.pid}\n`);
  } catch (error) {
    if (lockFd !== undefined) {
      try { fs.closeSync(lockFd); } catch (_) {}
      try { fs.unlinkSync(lockPath); } catch (_) {}
    }
    if (error.code === 'EEXIST') {
      throw new Error(`Another Catalyst DC update may be running (${lockPath} exists).`);
    }
    throw error;
  }

  const tempPath = `${configPath}.catalyst-dc.${process.pid}.tmp`;
  try {
    const exists = fs.existsSync(configPath);
    const original = exists ? fs.readFileSync(configPath, 'utf8') : '';
    const content = transform(original);
    let mode = 0o600;
    if (exists) {
      mode = fs.statSync(configPath).mode & 0o777;
      fs.copyFileSync(configPath, `${configPath}.catalyst-dc.bak`);
      fs.chmodSync(`${configPath}.catalyst-dc.bak`, mode);
    }
    fs.writeFileSync(tempPath, content, { encoding: 'utf8', mode });
    const current = fs.existsSync(configPath) ? fs.readFileSync(configPath, 'utf8') : '';
    if (current !== original) {
      throw new Error(`${configPath} changed while it was being updated; nothing was written. Run the command again.`);
    }
    fs.renameSync(tempPath, configPath);
  } finally {
    try {
      if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
    } catch (_) {
      // Best-effort cleanup only.
    }
    try {
      if (lockFd !== undefined) fs.closeSync(lockFd);
      fs.unlinkSync(lockPath);
    } catch (_) {
      // Best-effort cleanup only.
    }
  }
}

function atomicWriteWithBackup(configPath, content) {
  updateConfig(configPath, () => content);
}

module.exports = {
  DC_URLS,
  PLUGIN_NAME,
  SERVER_TO_DC,
  activeInstallations,
  atomicWriteWithBackup,
  effectiveState,
  parseToml,
  readDcPolicies,
  updateConfig,
  updateDcPolicy,
};
