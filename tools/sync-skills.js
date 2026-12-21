#!/usr/bin/env node
// Copies this repo's skills/ into another plugin repo so its copy cannot drift.
// Usage: node tools/sync-skills.js <target-repo-dir> [--check]
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const check = args.includes('--check');
const targetArg = args.find((a) => !a.startsWith('--'));

if (!targetArg) {
  console.error('Usage: node tools/sync-skills.js <target-repo-dir> [--check]');
  process.exit(2);
}

const sourceDir = path.join(root, 'skills');
const targetDir = path.join(path.resolve(targetArg), 'skills');

const realOf = (p) => { try { return fs.realpathSync(p); } catch { return path.resolve(p); } };
if (realOf(targetDir) === realOf(sourceDir)) {
  console.error('The target must be a different repository than this one.');
  process.exit(2);
}

function list(dir, base = dir) {
  if (!fs.existsSync(dir)) return new Map();
  const files = new Map();
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      for (const [rel, buf] of list(full, base)) files.set(rel, buf);
    } else {
      files.set(path.relative(base, full), fs.readFileSync(full));
    }
  }
  return files;
}

const want = list(sourceDir);
const have = list(targetDir);
const differences = [];
for (const [rel, buf] of want) {
  if (!have.has(rel)) differences.push(`missing: ${rel}`);
  else if (!have.get(rel).equals(buf)) differences.push(`differs: ${rel}`);
}
for (const rel of have.keys()) {
  if (!want.has(rel)) differences.push(`extra: ${rel}`);
}

if (check) {
  if (differences.length) {
    console.error(`${targetDir} is out of sync with skills/:`);
    differences.forEach((d) => console.error(`  ${d}`));
    process.exit(1);
  }
  console.log(`${targetDir} matches skills/`);
} else {
  fs.rmSync(targetDir, { recursive: true, force: true });
  fs.cpSync(sourceDir, targetDir, { recursive: true });
  console.log(`synced ${want.size} files into ${targetDir}`);
}
