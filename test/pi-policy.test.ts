import test from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const piExtensionModule = pathToFileURL(join(process.cwd(), 'integrations/pi-memory.mjs')).href;
const { createPiMemoryExtension } = await import(piExtensionModule);

test('Pi startup notifies safe memory outcomes and tolerates missing or failing UI', async () => {
  const root = mkdtempSync(join(tmpdir(), 'pi-notice-'));
  const bin = join(root, 'bin');
  const cwd = join(root, 'project');
  mkdirSync(bin); mkdirSync(cwd);
  const fakeMem = join(bin, 'mem');
  const start = async (output: string | null, withUi = true, throwUi = false) => {
    if (output === null) rmSync(fakeMem, { force: true });
    else writeFileSync(fakeMem, `#!/bin/sh\nprintf '%s' '${output}'\n`);
    if (output !== null) chmodSync(fakeMem, 0o755);
    const notices: string[] = [];
    const handlers = new Map<string, (...args: any[]) => unknown>();
    createPiMemoryExtension({ env: { PATH: bin, HOME: root } })({
      on: (event: string, handler: (...args: any[]) => unknown) => handlers.set(event, handler),
    } as any);
    const ui = { notify: (message: string) => { if (throwUi) throw new Error('internal ui detail'); notices.push(message); } };
    await handlers.get('session_start')!({}, withUi ? { cwd, ui } : { cwd });
    const before = await handlers.get('before_agent_start')!({ systemPrompt: 'host prompt' }) as { systemPrompt: string; message?: unknown };
    assert.match(before.systemPrompt, /host prompt/);
    return notices;
  };
  try {
    assert.deepEqual(await start('{"warning":"safe","memories":[{"id":"x","type":"decision","scope":"s","text":"SECRET MEMORY","origin":"t","date":"d"}]}'), ['Memoria: cargada']);
    assert.deepEqual(await start('{"warning":"safe","memories":[]}'), ['Memoria: sin recuerdos']);
    assert.deepEqual(await start('not-json'), ['Memoria: no disponible']);
    assert.deepEqual(await start(null), ['Memoria: no disponible']);
    assert.deepEqual(await start('not-json', true, true), []);
    assert.deepEqual(await start('not-json', false), []);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('Pi startup and agent events apply local-review policy when memory server is absent', async () => {
  const cwd = mkdtempSync(join(tmpdir(), 'pi-policy-'));
  const handlers = new Map<string, (...args: any[]) => unknown>();
  try {
    createPiMemoryExtension({ env: { PATH: '', HOME: cwd, XDG_STATE_HOME: join(cwd, 'state') } })({
      on: (event: string, handler: (...args: any[]) => unknown) => handlers.set(event, handler),
    } as any);
    await handlers.get('session_start')!({}, { cwd });
    const result = await handlers.get('before_agent_start')!({ systemPrompt: 'existing prompt' }) as {
      systemPrompt: string; message?: { customType: string; display: boolean };
    };
    assert.match(result.systemPrompt, /existing prompt/);
    assert.match(result.systemPrompt, /propuestas locales y avisa discretamente que quedan pendientes de revisión/);
    assert.match(result.systemPrompt, /Continúa sin esperar respuesta/);
    assert.match(result.systemPrompt, /proceso humano separado con autorización privilegiada/);
    assert.match(result.systemPrompt, /No solicites, recibas ni uses el token privilegiado/);
    assert.match(result.systemPrompt, /no ejecutes confirmación ni `memory_save` por iniciativa propia/);
    assert.equal(result.message, undefined, 'absent mem server does not block or fabricate context');
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});
