import test from 'node:test';
import assert from 'node:assert/strict';
import { prepareAutonomousMemory } from '../src/domain/autonomous-memory.js';

const memory = (text: string) => ({ id: 'retry-id', type: 'decision', scope: 'project:one', text, origin: 'client-claim', date: '1999-01-01' });

test('autonomous memory rejects multiline, oversized, and evident synthetic credentials generically', () => {
  for (const text of [
    'line one\nline two', 'x'.repeat(2001), 'password=synthetic-value', 'TOKEN: synthetic-value',
    'Bearer synthetic.token.value', '-----BEGIN PRIVATE KEY-----\nfake\n-----END PRIVATE KEY-----',
  ]) assert.equal(prepareAutonomousMemory(memory(text)), undefined);
  const allowed = prepareAutonomousMemory(memory('safe concise fact'))!;
  assert.equal(allowed.origin, 'memory-ai-autonomous');
  assert.match(allowed.date, /^\d{4}-\d{2}-\d{2}$/);
  assert.deepEqual(Object.keys(allowed).sort(), ['date', 'id', 'origin', 'scope', 'text', 'type']);
});

test('autonomous metadata is server-fixed and retries retain identity', () => {
  const result = prepareAutonomousMemory(memory('safe concise fact'), new Date('2025-02-03T23:59:59.999Z'));
  assert.deepEqual(result, { ...memory('safe concise fact'), origin: 'memory-ai-autonomous', date: '2025-02-03' });
  assert.equal(prepareAutonomousMemory(memory('safe concise fact'), new Date('2025-02-03T00:00:00Z'))?.id, 'retry-id');
});
