import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';

/** Resolve a repository-local opt-in, otherwise use the Git root name. */
export function resolveProjectScope(cwd: string = process.cwd()): string {
  let root: string;
  try { root = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); }
  catch {
    let directory = resolve(cwd);
    while (true) {
      if (existsSync(`${directory}/.git`)) throw new Error('Project scope configuration unavailable.');
      const parent = dirname(directory);
      if (parent === directory) break;
      directory = parent;
    }
    throw new Error('Project scope unavailable.');
  }
  let configured: string | undefined;
  try {
    configured = execFileSync('git', ['config', '--null', '--local', '--get-all', 'flucastr-memory.scope'], {
      cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch (error) {
    const code = (error as NodeJS.ErrnoException & { status?: number }).status;
    if (code !== 1) throw new Error('Project scope configuration unavailable.');
  }
  if (configured !== undefined) {
    const entries = configured.split('\0');
    if (entries.at(-1) === '') entries.pop();
    if (entries.length !== 1 || !/^project:[^\s\u0000]+$/.test(entries[0]!) || entries[0]!.length > 256) {
      throw new Error('Project scope configuration invalid.');
    }
    return entries[0]!;
  }
  const name = basename(root);
  if (!name || name.trim() !== name) throw new Error('Project scope unavailable.');
  return `project:${name}`;
}
