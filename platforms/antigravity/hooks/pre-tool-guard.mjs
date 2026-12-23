#!/usr/bin/env node
// PreToolUse guard: asks for confirmation before Catalyst CLI commands that
// deploy, delete, import, roll back, or change remote configuration.
// Reads toolCall.args.CommandLine from stdin. Unreadable input asks.

const ASK = {
  decision: 'ask',
  reason:
    'This Catalyst command deploys, deletes, imports, or changes remote resources. Confirm the project, data center and environment first.',
};
const ALLOW = { decision: 'allow' };

const VALUE_FLAGS = new Set([
  '-p',
  '--project',
  '--token',
  '--api-key',
  '--dc',
  '--org',
  '--memory',
  '--table',
  '--config',
  '--name',
  '--only',
  '--except',
]);

const RISKY = [
  ['deploy'],
  ['functions', 'delete'],
  ['functions', 'deploy'],
  ['functions', 'config'],
  ['functions:delete'],
  ['functions:deploy'],
  ['functions:config'],
  ['appsail', 'deploy'],
  ['appsail', 'unlink'],
  ['appsail:deploy'],
  ['slate', 'deploy'],
  ['slate', 'delete'],
  ['slate', 'rollback'],
  ['slate', 'unlink'],
  ['slate', 'env', 'set'],
  ['slate', 'env', 'unset'],
  ['slate:deploy'],
  ['slate:delete'],
  ['datastore', 'import'],
  ['ds:import'],
  ['project', 'import'],
  ['project:import'],
  ['project', 'reset'],
  ['project:reset'],
  ['iac:import'],
  ['config', 'delete'],
  ['config:delete'],
  ['api-gateway', 'deploy'],
  ['api-gateway', 'disable'],
  ['apig:disable'],
  ['client:delete'],
];

function write(out) {
  process.stdout.write(JSON.stringify(out));
}

function tokenize(input) {
  const tokens = [];
  let cur = '';
  let quote = null;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quote) {
      if (ch === quote) quote = null;
      else if (ch === '\\' && quote === '"' && i + 1 < input.length) cur += input[++i];
      else cur += ch;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (/\s/.test(ch)) {
      if (cur) {
        tokens.push(cur);
        cur = '';
      }
      continue;
    }
    cur += ch;
  }
  if (cur) tokens.push(cur);
  return tokens;
}

function splitCommands(input) {
  const parts = [];
  let cur = '';
  let quote = null;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quote) {
      cur += ch;
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      cur += ch;
      continue;
    }
    if (ch === '\n' || ch === ';' || ch === '|' || (ch === '&' && input[i + 1] === '&') || (ch === '|' && input[i + 1] === '|')) {
      if (cur.trim()) parts.push(cur.trim());
      cur = '';
      if ((ch === '&' && input[i + 1] === '&') || (ch === '|' && input[i + 1] === '|')) i++;
      continue;
    }
    cur += ch;
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

function basename(token) {
  return String(token || '')
    .replace(/^.*[\\/]/, '')
    .replace(/\.(cmd|exe|bat)$/i, '')
    .toLowerCase();
}

function unwrap(tokens) {
  let i = 0;
  while (i < tokens.length) {
    const token = tokens[i];
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(token)) {
      i++;
      continue;
    }
    const name = basename(token);
    if (name === 'sudo' || name === 'command' || name === 'env' || name === 'noglob' || name === 'nohup' || name === 'time' || name === 'nice' || name === 'npx' || name === 'bunx') {
      i++;
      continue;
    }
    if ((name === 'bash' || name === 'sh' || name === 'zsh') && tokens[i + 1] && /^-[^-]*c/.test(tokens[i + 1])) {
      return { nested: tokens[i + 2] || '' };
    }
    break;
  }
  return { tokens: tokens.slice(i) };
}

function commandPath(tokens) {
  const path = [];
  for (let i = 1; i < tokens.length; i++) {
    const token = tokens[i];
    if (token === '--') break;
    if (token.startsWith('-')) {
      if (VALUE_FLAGS.has(token) && i + 1 < tokens.length && !tokens[i + 1].startsWith('-')) i++;
      continue;
    }
    path.push(token.toLowerCase());
    if (path.length >= 3) break;
  }
  return path;
}

function hasRemoteProduction(tokens) {
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (token === '--production' || token === '--remote=production') return true;
    if (token === '--remote' && String(tokens[i + 1] || '').toLowerCase() === 'production') return true;
  }
  return false;
}

function isHelp(tokens, path) {
  if (path[0] === 'help') return true;
  return tokens.includes('--help') || tokens.includes('-h');
}

function pathIsRisky(path) {
  return RISKY.some((want) => want.every((part, idx) => path[idx] === part));
}

function commandIsRisky(command) {
  for (const part of splitCommands(command)) {
    const tokens = tokenize(part);
    const unwrapped = unwrap(tokens);
    if (unwrapped.nested != null) {
      if (commandIsRisky(unwrapped.nested)) return true;
      continue;
    }
    const run = unwrapped.tokens;
    if (!run.length) continue;
    const bin = basename(run[0]);
    if (bin !== 'catalyst' && bin !== 'zcatalyst') continue;
    const path = commandPath(run);
    if (isHelp(run, path)) continue;
    if (hasRemoteProduction(run) || pathIsRisky(path)) return true;
  }
  return false;
}

let input = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => (input += chunk));
process.stdin.on('end', () => {
  let command = '';
  try {
    const payload = JSON.parse(input);
    const value = payload && payload.toolCall && payload.toolCall.args && payload.toolCall.args.CommandLine;
    if (typeof value !== 'string') {
      write(ASK);
      return;
    }
    command = value;
  } catch {
    write(ASK);
    return;
  }
  write(commandIsRisky(command) ? ASK : ALLOW);
});
