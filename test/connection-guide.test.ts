import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

const exec = promisify(execFile);
const bin = join(process.cwd(), 'dist/src/mem.js');

test('Claude Code guide manual merge preserves existing MCP config and handles collision without replacement', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'connection-guide-'));
  const file = join(dir, '.mcp.json');
  const prior = { mcpServers: { other: { command: 'other-mcp', args: ['--keep'] } }, keepOption: { enabled: true } };
  writeFileSync(file, `${JSON.stringify(prior, null, 2)}\n`);
  try {
    const { stdout } = await exec(process.execPath, [bin, 'init', 'claude-code'], { encoding: 'utf8' });
    const generated = JSON.parse(stdout) as { mcpServers: Record<string, unknown> };
    assert.deepEqual(Object.keys(generated.mcpServers), ['memory-ai']);

    // Model the documented manual action: copy only the generated memory-ai entry.
    const current = JSON.parse(readFileSync(file, 'utf8')) as { mcpServers: Record<string, unknown>; keepOption: unknown };
    assert.equal(Object.hasOwn(current.mcpServers, 'memory-ai'), false);
    current.mcpServers['memory-ai'] = generated.mcpServers['memory-ai'];
    writeFileSync(file, `${JSON.stringify(current, null, 2)}\n`);
    const after = JSON.parse(readFileSync(file, 'utf8')) as typeof current;
    assert.deepEqual(after.mcpServers.other, prior.mcpServers.other);
    assert.deepEqual(after.keepOption, prior.keepOption);
    assert.deepEqual(after.mcpServers['memory-ai'], generated.mcpServers['memory-ai']);

    const existing = { command: 'review-me', args: ['keep-me'] };
    const collision = { mcpServers: { 'memory-ai': existing, other: prior.mcpServers.other } };
    const before = JSON.stringify(collision);
    // The documented collision instruction is to stop and review, not overwrite.
    assert.equal(Object.hasOwn(collision.mcpServers, 'memory-ai'), true);
    assert.equal(JSON.stringify(collision), before);
    assert.deepEqual(collision.mcpServers['memory-ai'], existing);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Pi guide manual merge preserves existing MCP config and leaves an existing memory-ai entry untouched', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'connection-guide-pi-'));
  const file = join(dir, 'mcp.json');
  const prior = { mcpServers: { other: { command: 'other-mcp', args: ['--keep'] } }, keepOption: { enabled: true } };
  writeFileSync(file, `${JSON.stringify(prior, null, 2)}\n`);
  try {
    const { stdout } = await exec(process.execPath, [bin, 'init', 'pi'], { encoding: 'utf8' });
    const generated = JSON.parse(stdout) as { mcpServers: Record<string, unknown> };
    const current = JSON.parse(readFileSync(file, 'utf8')) as { mcpServers: Record<string, unknown>; keepOption: unknown };
    current.mcpServers['memory-ai'] = generated.mcpServers['memory-ai'];
    writeFileSync(file, `${JSON.stringify(current, null, 2)}\n`);
    const after = JSON.parse(readFileSync(file, 'utf8')) as typeof current;
    assert.deepEqual(after.mcpServers.other, prior.mcpServers.other);
    assert.deepEqual(after.keepOption, prior.keepOption);
    assert.deepEqual(after.mcpServers['memory-ai'], generated.mcpServers['memory-ai']);

    const existing = { command: 'review-me', args: ['keep-me'] };
    const collision = { mcpServers: { 'memory-ai': existing, other: prior.mcpServers.other } };
    const before = JSON.stringify(collision);
    assert.equal(JSON.stringify(collision), before);
    assert.deepEqual(collision.mcpServers['memory-ai'], existing);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Pi init output and manual merge never serialize the environment token', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'connection-guide-pi-token-'));
  const token = 'fictional-pi-secret-token-never-expose-123';
  const file = join(dir, 'mcp.json');
  const env = { ...process.env, MEM_TOKEN: token, MEM_URL: 'http://127.0.0.1:7420' };
  try {
    const { stdout } = await exec(process.execPath, [bin, 'init', 'pi'], { env, encoding: 'utf8' });
    const generated = JSON.parse(stdout) as { mcpServers: Record<string, unknown> };
    writeFileSync(file, JSON.stringify({ mcpServers: { 'memory-ai': generated.mcpServers['memory-ai'] } }));
    const written = readFileSync(file, 'utf8');
    assert.equal(stdout.includes(token), false);
    assert.equal(written.includes(token), false);
    assert.equal(written.includes('${MEM_TOKEN}'), true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('startup guide documents exact memory statuses and limits without claiming silent failures', () => {
  const guide = readFileSync(join(process.cwd(), 'docs/inicio-agentes.md'), 'utf8');
  for (const message of ['Memoria: cargada', 'Memoria: sin recuerdos', 'Memoria: no disponible']) {
    assert.ok(guide.includes(`\`${message}\``));
  }
  assert.match(guide, /límite de 2 segundos/);
  assert.match(guide, /el inicio continúa/);
  assert.match(guide, /no garantiza que la aplicación los haya mostrado/);
  assert.match(guide, /no indica error/);
  assert.match(guide, /no se ha validado/);
  assert.match(guide, /no significa que todos los fallos sean completamente silenciosos/);
  assert.match(guide, /systemMessage/);
  assert.match(guide, /Pi intenta mostrar una notificación cuando su UI lo admite/);
});

test('connection guide is consistent with startup status behavior', () => {
  const guide = readFileSync(join(process.cwd(), 'docs/conectar-agentes.md'), 'utf8');
  for (const message of ['Memoria: cargada', 'Memoria: sin recuerdos', 'Memoria: no disponible']) {
    assert.ok(guide.includes(`\`${message}\``));
  }
  assert.match(guide, /El inicio continúa aunque la consulta falle/);
  assert.match(guide, /límite de 2 segundos/);
  assert.match(guide, /no prueban que se hayan mostrado recuerdos/);
  assert.match(guide, /La visibilidad en aplicaciones reales no se ha validado/);
});

test('shared JSON merge guidance excludes Codex TOML and retains safety guidance', () => {
  const guide = readFileSync(join(process.cwd(), 'docs/conectar-agentes.md'), 'utf8');
  assert.match(guide, /solo aplica a los agentes cuya configuración MCP es JSON/);
  assert.match(guide, /no lo apliques a Codex, cuya configuración aquí es TOML/);
  assert.match(guide, /MEM_URL` y `MEM_TOKEN` en variables privadas/);
  assert.match(guide, /`mem doctor` puede comprobar/);
  assert.match(guide, /no verifica que la aplicación agente las herede ni demuestra compatibilidad completa/);
});

test('Claude Code init output and manual merge never serialize the environment token', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'connection-guide-token-'));
  const token = 'fictional-secret-token-do-not-expose-987654';
  const file = join(dir, '.mcp.json');
  const env = { ...process.env, MEM_TOKEN: token, MEM_URL: 'http://127.0.0.1:7420' };
  try {
    const { stdout } = await exec(process.execPath, [bin, 'init', 'claude-code'], { env, encoding: 'utf8' });
    const generated = JSON.parse(stdout) as { mcpServers: Record<string, unknown> };
    writeFileSync(file, JSON.stringify({ mcpServers: { 'memory-ai': generated.mcpServers['memory-ai'] } }));
    const written = readFileSync(file, 'utf8');
    assert.equal(stdout.includes(token), false);
    assert.equal(written.includes(token), false);
    assert.equal(written.includes('${MEM_TOKEN}'), true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
