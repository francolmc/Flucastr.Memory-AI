import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, symlink, writeFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const hook = fileURLToPath(new URL('../scripts/permission-hook.mjs', import.meta.url));
const DENY = { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny' } };
const ASK = { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'ask' } };

function run(input) {
  const result = spawnSync(process.execPath, [hook], {
    input: typeof input === 'string' ? input : JSON.stringify(input),
    encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout.trim() ? JSON.parse(result.stdout) : null;
}

async function fixture(t) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'permission-hook-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await mkdir(path.join(dir, '.ssh'));
  await mkdir(path.join(dir, '.aws'));
  await mkdir(path.join(dir, 'folder'));
  await writeFile(path.join(dir, 'plain.txt'), 'fictional');
  await writeFile(path.join(dir, '.env'), 'fictional secret');
  await writeFile(path.join(dir, '.env.example'), 'sample only');
  await writeFile(path.join(dir, '.ssh', 'id_ed25519'), 'fictional key');
  await writeFile(path.join(dir, '.aws', 'credentials'), 'fictional credentials');
  await writeFile(path.join(dir, 'service.pem'), 'fictional key');
  await writeFile(path.join(dir, 'service.key'), 'fictional key');
  await writeFile(path.join(dir, 'credentials.json'), 'fictional credentials');
  await symlink(path.join(dir, '.env'), path.join(dir, 'env-link'));
  return dir;
}

test('Bash asks in default mode and denies every other or absent mode', () => {
  assert.deepEqual(run({ tool_name: 'Bash', permission_mode: 'default', tool_input: { command: 'true' } }), ASK);
  for (const mode of ['acceptEdits', 'plan', 'bypassPermissions', undefined]) {
    const input = { tool_name: 'Bash', tool_input: { command: 'true' } };
    if (mode !== undefined) input.permission_mode = mode;
    assert.deepEqual(run(input), DENY);
  }
});

test('sensitive paths, symlinks, and recursive directory searches are denied; ordinary files stay in normal flow', async (t) => {
  const dir = await fixture(t);
  const file = (name) => path.join(dir, name);
  for (const [tool_name, field] of [['Read', 'file_path'], ['Grep', 'path'], ['Glob', 'path']]) {
    for (const target of [file('.env'), file('.ssh/id_ed25519'), file('.aws/credentials'), file('service.pem'), file('service.key'), file('credentials.json'), file('env-link')]) {
      assert.deepEqual(run({ tool_name, tool_input: { [field]: target } }), DENY, `${tool_name} ${target}`);
    }
    assert.deepEqual(run({ tool_name, tool_input: { [field]: dir } }), DENY, `${tool_name} directory`);
    assert.equal(run({ tool_name, tool_input: { [field]: file('plain.txt') } }), null, `${tool_name} ordinary file`);
  }
  assert.equal(run({ tool_name: 'Read', tool_input: { file_path: file('.env.example') } }), null);
  assert.deepEqual(run({ tool_name: 'Read', tool_input: { file_path: path.join(dir, 'folder', '..', '.env') } }), DENY);
});

test('requested sensitive symlink names and traversal components deny for every file tool', async (t) => {
  const dir = await fixture(t);
  await symlink(path.join(dir, 'plain.txt'), path.join(dir, '.env.alias'));
  await symlink(path.join(dir, 'folder'), path.join(dir, 'credentials'));
  await writeFile(path.join(dir, 'folder', 'ordinary.txt'), 'fictional');
  const targets = [
    `${dir}/.env.alias`,
    `${dir}/credentials/ordinary.txt`,
    `${dir}/.ssh/../plain.txt`,
    `${dir}/folder/../env-link`,
  ];
  for (const [tool_name, field] of [['Read', 'file_path'], ['Grep', 'path'], ['Glob', 'path']]) {
    for (const target of targets) {
      assert.deepEqual(run({ tool_name, tool_input: { [field]: target } }), DENY, `${tool_name} ${target}`);
    }
  }
});

test('Bash denies missing, invalid, and empty commands in default mode', () => {
  for (const tool_input of [undefined, null, [], 'true', {}, { command: null }, { command: 1 }, { command: '' }, { command: '   ' }]) {
    assert.deepEqual(run({ tool_name: 'Bash', permission_mode: 'default', tool_input }), DENY, JSON.stringify(tool_input));
  }
});

test('invalid input, unknown tools, missing paths, and unresolved paths deny without leaking content', async (t) => {
  const dir = await fixture(t);
  for (const input of ['', 'not json', 'null', '{}']) assert.deepEqual(run(input), DENY);
  assert.deepEqual(run({ tool_name: 'Mystery', tool_input: {} }), DENY);
  assert.deepEqual(run({ tool_name: 'Read', tool_input: {} }), DENY);
  assert.deepEqual(run({ tool_name: 'Grep', tool_input: { path: path.join(dir, 'missing') } }), DENY);
  assert.deepEqual(run({ tool_name: 'Glob', tool_input: { path: dir } }), DENY);
});
