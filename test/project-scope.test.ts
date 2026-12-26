import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { resolveProjectScope } from '../src/project-scope.js';

test('project scope honors one valid local setting and rejects invalid, empty, duplicate, or inaccessible settings', () => {
  const root = mkdtempSync(join(tmpdir(), 'project-scope-'));
  const repo = join(root, 'repo'); mkdirSync(repo); execFileSync('git', ['init', '-q'], { cwd: repo });
  const outside = join(root, 'outside'); mkdirSync(outside);
  const sameNameParent = join(root, 'same-name-copies');
  const sameNameA = join(sameNameParent, 'first', 'repo'); const sameNameB = join(sameNameParent, 'second', 'repo');
  mkdirSync(sameNameA, { recursive: true }); mkdirSync(sameNameB, { recursive: true });
  execFileSync('git', ['init', '-q'], { cwd: sameNameA }); execFileSync('git', ['init', '-q'], { cwd: sameNameB });
  assert.equal(resolveProjectScope(sameNameA), 'project:repo');
  assert.equal(resolveProjectScope(sameNameB), 'project:repo');
  const config = (...args: string[]) => execFileSync('git', ['config', '--local', ...args], { cwd: repo, stdio: 'ignore' });
  try {
    assert.equal(resolveProjectScope(repo), 'project:repo');
    config('flucastr-memory.scope', 'project:shared');
    assert.equal(resolveProjectScope(repo), 'project:shared');
    for (const value of ['invalid', '', 'project:bad value']) {
      execFileSync('git', ['config', '--local', '--unset-all', 'flucastr-memory.scope'], { cwd: repo, stdio: 'ignore' });
      config('flucastr-memory.scope', value);
      assert.throws(() => resolveProjectScope(repo), /Project scope configuration invalid/);
    }
    execFileSync('git', ['config', '--local', '--unset-all', 'flucastr-memory.scope'], { cwd: repo, stdio: 'ignore' });
    config('--add', 'flucastr-memory.scope', 'project:first'); config('--add', 'flucastr-memory.scope', 'project:second');
    assert.throws(() => resolveProjectScope(repo), /Project scope configuration invalid/);
    assert.throws(() => resolveProjectScope(outside), /Project scope unavailable\./);
    const brokenCheckout = join(root, 'broken-checkout'); mkdirSync(join(brokenCheckout, '.git'), { recursive: true });
    const badGit = join(root, 'bad-git'); mkdirSync(badGit);
    const gitPath = join(badGit, 'git'); writeFileSync(gitPath, `#!/bin/sh\ncase "$*" in *rev-parse*) printf '%s\\n' '${repo}' ;; *) exit 128 ;; esac\n`, { mode: 0o755 });
    const oldPath = process.env.PATH;
    const brokenPath = join(root, 'broken-git'); mkdirSync(brokenPath);
    writeFileSync(join(brokenPath, 'git'), '#!/bin/sh\nexit 128\n', { mode: 0o755 });
    try {
      process.env.PATH = badGit;
      assert.throws(() => resolveProjectScope(repo), /Project scope configuration unavailable/);
      process.env.PATH = brokenPath;
      assert.throws(() => resolveProjectScope(brokenCheckout), /Project scope configuration unavailable/);
      assert.throws(() => resolveProjectScope(outside), /Project scope unavailable\./);
    } finally { if (oldPath === undefined) delete process.env.PATH; else process.env.PATH = oldPath; }
  } finally { rmSync(root, { recursive: true, force: true }); }
});
