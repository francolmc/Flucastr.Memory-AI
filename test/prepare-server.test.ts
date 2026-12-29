import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const root = process.cwd();
const script = join(root, 'scripts/prepare-server.mjs');
const analyze = '/usr/bin/systemd-analyze';
const args = (out: string) => ['--out', out, '--user', 'nobody', '--home', '/tmp/home space', '--repo', root, '--node', process.execPath, '--db', '/tmp/home space/.mem/db.sqlite', '--backup-dir', '/tmp/home space/backups'];
const run = (values: string[]) => spawnSync(process.execPath, [script, ...values], { encoding: 'utf8', cwd: root });

test('WSL guide validates and installs the generated, reviewed copies', async () => {
  const guide = await readFile(join(root, 'docs/operacion-wsl.md'), 'utf8');
  assert.match(guide, /^SERVICE="\$PREP_DIR\/flucastr-memory\.service"$/m);
  assert.match(guide, /^CRON="\$PREP_DIR\/flucastr-memory\.cron"$/m);
  const commands = guide.split('\n').filter(line => /^(?:systemd-analyze verify|sudo install\b)/.test(line));
  assert.deepEqual(commands, [
    'systemd-analyze verify "$SERVICE"',
    'sudo install -o root -g root -m 644 "$SERVICE" /etc/systemd/system/flucastr-memory.service',
    'sudo install -o root -g root -m 644 "$CRON" /etc/cron.d/flucastr-memory',
  ]);
});

test('prepare-server renders both templates, validates systemd and never overwrites or partially creates', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'prepare-server test '));
  try {
    const out = join(dir, 'out'); await mkdir(out);
    const first = run(args(out)); assert.equal(first.status, 0, first.stderr);
    const servicePath = join(out, 'flucastr-memory.service'); const cronPath = join(out, 'flucastr-memory.cron');
    const service = await readFile(servicePath, 'utf8'); const cron = await readFile(cronPath, 'utf8');
    assert.doesNotMatch(service + cron, /@[A-Z0-9_]+@/);
    assert.match(service, /^User=nobody$/m); assert.match(service, /HOME=\/tmp\/home space/);
    assert.match(cron, /\/tmp\/home space\/backups/);
    const mode = (await stat(servicePath)).mode & 0o777; assert.equal(mode, 0o600);
    const verify = spawnSync(analyze, ['verify', servicePath], { encoding: 'utf8' }); assert.equal(verify.status, 0, verify.stderr || verify.stdout);
    const second = run(args(out)); assert.notEqual(second.status, 0); assert.equal(await readFile(servicePath, 'utf8'), service); assert.equal(await readFile(cronPath, 'utf8'), cron);
    const occupied = join(dir, 'occupied'); await mkdir(occupied); await writeFile(join(occupied, 'flucastr-memory.cron'), 'keep me');
    const conflict = run(args(occupied)); assert.notEqual(conflict.status, 0); assert.equal((await readdir(occupied)).join(','), 'flucastr-memory.cron'); assert.equal(await readFile(join(occupied, 'flucastr-memory.cron'), 'utf8'), 'keep me');
    for (const invalid of [['--user', 'bad;name'], ['--home', '/tmp/bad\npath'], ['--repo', '/tmp/repo with spaces']]) {
      const badArgs = args(join(dir, 'bad' + Math.random())); badArgs[badArgs.indexOf(invalid[0]) + 1] = invalid[1];
      assert.notEqual(run(badArgs).status, 0);
    }
    assert.equal((await readdir(dir)).filter(name => name.startsWith('bad')).length, 0);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('prepare-server rolls back a file it created when the other destination was already occupied', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'prepare-server conflict '));
  try {
    await writeFile(join(dir, 'flucastr-memory.cron'), 'existing');
    const result = run(args(dir)); assert.notEqual(result.status, 0);
    assert.deepEqual((await readdir(dir)).sort(), ['flucastr-memory.cron']);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
