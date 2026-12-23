#!/usr/bin/env node
/*
 * Smoke-test the five session hooks against a fixture Catalyst workspace.
 * Runs on POSIX and Windows: Node launches each hook, and the checks look at
 * JSON output rather than shell syntax.
 */
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const repoRoot = path.resolve(__dirname, '..');
fs.mkdirSync(os.tmpdir(), { recursive: true });
const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'catalyst-hook-'));
const rc = {
  defaults: { project: 1, env: 1 },
  actives: { project: 1, env: 1 },
  projects: [
    {
      idx: 1,
      id: 'proj-1',
      name: 'Hook Fixture',
      domain: { id: 'd1', name: 'hook-fixture.catalystserverless.com' },
      timezone: 'Asia/Kolkata',
      env: [{ idx: 1, id: 'org-1', name: 'Development', type: 'development' }],
    },
  ],
};
fs.writeFileSync(path.join(fixture, '.catalystrc'), JSON.stringify(rc, null, 2));

const hooks = [
  {
    name: 'claude',
    script: path.join(repoRoot, 'platforms/claude/hooks/catalyst-context.js'),
    env: { CLAUDE_PROJECT_DIR: fixture, CLAUDE_PLUGIN_ROOT: repoRoot },
    stdin: '',
    assert(doc) {
      if (!doc.systemMessage || !doc.hookSpecificOutput || !doc.hookSpecificOutput.additionalContext) {
        throw new Error('claude output missing systemMessage or additionalContext');
      }
      return doc.hookSpecificOutput.additionalContext;
    },
  },
  {
    name: 'cursor',
    script: path.join(repoRoot, 'platforms/cursor/hooks/catalyst-context.js'),
    env: { CURSOR_PLUGIN_ROOT: repoRoot },
    stdin: JSON.stringify({ workspace_roots: [fixture] }),
    assert(doc) {
      if (!doc.additional_context) throw new Error('cursor output missing additional_context');
      return doc.additional_context;
    },
  },
  {
    name: 'codex',
    script: path.join(repoRoot, 'platforms/codex/hooks/catalyst-context.js'),
    env: { PLUGIN_ROOT: repoRoot },
    stdin: JSON.stringify({ cwd: fixture }),
    assert(doc) {
      if (!doc.systemMessage || !doc.hookSpecificOutput || !doc.hookSpecificOutput.additionalContext) {
        throw new Error('codex output missing systemMessage or additionalContext');
      }
      return doc.hookSpecificOutput.additionalContext;
    },
  },
  {
    name: 'copilot',
    script: path.join(repoRoot, 'platforms/copilot/hooks/catalyst-context.js'),
    env: { PLUGIN_ROOT: repoRoot },
    stdin: JSON.stringify({ cwd: fixture }),
    assert(doc) {
      if (!doc.additionalContext || !doc.hookSpecificOutput || !doc.hookSpecificOutput.additionalContext) {
        throw new Error('copilot output missing additionalContext');
      }
      return doc.additionalContext;
    },
  },
  {
    name: 'antigravity',
    script: path.join(repoRoot, 'platforms/antigravity/hooks/session-start.cjs'),
    env: {},
    stdin: JSON.stringify({ workspacePaths: [fixture] }),
    assert(doc) {
      if (!Array.isArray(doc.injectSteps) || doc.injectSteps.length < 2) {
        throw new Error('antigravity output missing injectSteps');
      }
      return String(doc.injectSteps[1].ephemeralMessage || '');
    },
  },
];

function runHook(hook, cwd, stdin, env) {
  const result = spawnSync(process.execPath, [hook.script], {
    cwd,
    env: { ...process.env, ...hook.env, ...env },
    input: stdin,
    encoding: 'utf8',
    timeout: 20000,
    windowsHide: true,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`${hook.name} exited ${result.status}: ${result.stderr || result.stdout}`);
  }
  return result.stdout;
}

let failed = false;
try {
  for (const hook of hooks) {
    const silent = runHook(
      hook,
      os.tmpdir(),
      hook.stdin ? hook.stdin.replace(fixture, os.tmpdir()) : '',
      {
        CLAUDE_PROJECT_DIR: os.tmpdir(),
        CURSOR_PROJECT_DIR: os.tmpdir(),
        CODEX_WORKSPACE_ROOT: os.tmpdir(),
        COPILOT_PROJECT_DIR: os.tmpdir(),
      }
    );
    if (silent.trim()) {
      throw new Error(`${hook.name} printed output outside a Catalyst workspace`);
    }

    const raw = runHook(hook, fixture, hook.stdin);
    if (!raw.trim()) throw new Error(`${hook.name} printed nothing in a Catalyst workspace`);
    const doc = JSON.parse(raw);
    const context = hook.assert(doc);
    if (!/Org ID: org-1/.test(context) || !/project_id=proj-1/.test(context)) {
      throw new Error(`${hook.name} did not inject the fixture org and project`);
    }
    console.log(`ok ${hook.name}`);
  }

  const claudeHooks = JSON.parse(fs.readFileSync(path.join(repoRoot, 'platforms/claude/hooks/hooks.json'), 'utf8'));
  const claudeCommand = claudeHooks.hooks.SessionStart[0].hooks[0].command;
  if (/2>\/dev\/null|\|\| true/.test(claudeCommand)) {
    throw new Error('Claude hook command still uses POSIX redirection');
  }
  const copilotHooks = JSON.parse(fs.readFileSync(path.join(repoRoot, 'platforms/copilot/hooks/hooks.json'), 'utf8'));
  if (!copilotHooks.hooks.sessionStart[0].powershell) {
    throw new Error('Copilot hooks.json is missing the PowerShell command');
  }
  console.log('ok hook commands');
} catch (err) {
  failed = true;
  console.error(err && err.message ? err.message : err);
} finally {
  fs.rmSync(fixture, { recursive: true, force: true });
}

process.exit(failed ? 1 : 0);
