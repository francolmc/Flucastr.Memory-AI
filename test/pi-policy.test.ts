import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const piExtensionModule = pathToFileURL(join(process.cwd(), 'integrations/pi-memory.mjs')).href;
const { createPiMemoryExtension } = await import(piExtensionModule);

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
