#!/usr/bin/env node
import { open, readFile, unlink } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const required = ['out', 'user', 'home', 'repo', 'node', 'db', 'backup-dir'];
function fail(message) { console.error(`prepare-server: ${message}`); process.exitCode = 2; }
function parse(args) {
  const values = {};
  for (let i = 0; i < args.length; i++) {
    const flag = args[i];
    if (!flag?.startsWith('--') || !required.includes(flag.slice(2)) || values[flag.slice(2)] !== undefined) throw new Error(`invalid or duplicate option: ${flag}`);
    const value = args[++i];
    if (!value || value.startsWith('--')) throw new Error(`missing value for ${flag}`);
    values[flag.slice(2)] = value;
  }
  const missing = required.filter(key => values[key] === undefined);
  if (missing.length) throw new Error(`required options: ${missing.map(key => `--${key}`).join(', ')}`);
  return values;
}
function safePath(value, name, allowSpaces = true) {
  if (!value.startsWith('/') || value.split('/').some(part => part === '..') || !/^[A-Za-z0-9_./ -]+$/.test(value) || (!allowSpaces && value.includes(' '))) throw new Error(`${name} must be an absolute path using only letters, numbers, dot, underscore, hyphen${allowSpaces ? ' and spaces' : ''}`);
}
async function main() {
  const v = parse(process.argv.slice(2));
  if (!/^[A-Za-z_][A-Za-z0-9_-]*$/.test(v.user)) throw new Error('--user must be a simple account name');
  for (const [key, value] of Object.entries({ home: v.home, repo: v.repo, node: v.node, db: v.db, 'backup-dir': v['backup-dir'] })) safePath(value, `--${key}`, key !== 'repo');
  if (!v.repo.endsWith('/')) safePath(`${v.repo}/x`, '--repo', false);
  safePath(v.out, '--out');
  const out = resolve(v.out);
  const replacements = { '@MEM_USER@': v.user, '@MEM_HOME@': v.home, '@MEM_REPO@': v.repo, '@MEM_NODE@': v.node, '@MEM_DB@': v.db, '@MEM_BACKUP_DIR@': v['backup-dir'] };
  const files = [
    ['ops/flucastr-memory.service.in', 'flucastr-memory.service'],
    ['ops/flucastr-memory.cron.in', 'flucastr-memory.cron'],
  ];
  const rendered = await Promise.all(files.map(async ([source]) => {
    let text = await readFile(join(root, source), 'utf8');
    for (const [marker, value] of Object.entries(replacements)) text = text.split(marker).join(value);
    if (/@[A-Z0-9_]+@/.test(text)) throw new Error(`unresolved template marker in ${source}`);
    return text;
  }));
  const created = [];
  try {
    for (let i = 0; i < files.length; i++) {
      const path = join(out, files[i][1]);
      const handle = await open(path, 'wx', 0o600);
      created.push(path);
      try { await handle.writeFile(rendered[i], 'utf8'); } finally { await handle.close(); }
    }
  } catch (error) {
    for (const path of created.reverse()) { try { await unlink(path); } catch {} }
    if (error?.code === 'EEXIST') throw new Error(`destination already exists; no files were replaced`);
    throw error;
  }
  console.log(`Created ${files.map(([, name]) => join(out, name)).join(' and ')}`);
}
try { await main(); } catch (error) { fail(error instanceof Error ? error.message : 'preparation failed'); }
