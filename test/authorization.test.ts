import test from 'node:test';
import assert from 'node:assert/strict';
import { authorize } from '../src/domain/authorization.js';

const admin = { kind: 'privileged' } as const;
const agent = { kind: 'agent', projectScope: 'project:one', enabled: true } as const;

test('privileged principal permits recognized operations, without interpreting confirmation claims', () => {
  for (const operation of [
    { kind: 'search', scope: 'general' }, { kind: 'recent', scope: 'project:one' },
    { kind: 'save' }, { kind: 'forget' }, { kind: 'replace' }, { kind: 'markConflict' },
  ]) assert.equal(authorize(admin, operation), true);
  assert.equal(authorize({ ...admin, confirmedByUser: true }, { kind: 'save' }), false);
  assert.equal(authorize(admin, { kind: 'mystery', privileged: true }), false);
  assert.equal(authorize(admin, { kind: 'search', scope: 'bad scope' }), false);
});

test('agent search and recent allow project and general, but deny other or invalid scope', () => {
  for (const kind of ['search', 'recent']) {
    assert.equal(authorize(agent, { kind, scope: 'project:one' }), true);
    assert.equal(authorize(agent, { kind, scope: 'general' }), true);
    assert.equal(authorize(agent, { kind, scope: 'project:two' }), false);
    for (const scope of ['', 'project:', 'project: bad', 'rule']) assert.equal(authorize(agent, { kind, scope }), false);
  }
});

test('autonomous-save is always denied regardless of identity, autonomy, type, or valid scope', () => {
  const scopes = ['general', 'project:one', 'project:two'];
  const types = ['decision', 'learning', 'resolved-blocker', 'rule'];
  for (const principal of [admin, agent, { ...agent, enabled: false }]) {
    for (const scope of scopes) {
      for (const type of types) {
        assert.equal(authorize(principal, { kind: 'autonomous-save', scope, type }), false);
      }
    }
  }
  assert.equal(authorize(agent, { kind: 'autonomous-save', scope: 'project:one', type: 'learning', text: 'rule: do this' }), false);
});

test('agents and unrecognized or extra-field inputs fail closed', () => {
  for (const operation of [{ kind: 'save' }, { kind: 'forget' }, { kind: 'replace' }, { kind: 'markConflict' }, { kind: 'admin' }]) {
    assert.equal(authorize(agent, operation), false);
  }
  for (const principal of [null, {}, { kind: 'admin' }, { kind: 'agent', projectScope: 'general', enabled: true },
    { kind: 'agent', projectScope: 'project:one', enabled: 'true' }, { kind: 'agent', projectScope: 'project:one', enabled: true, privileged: true }]) {
    assert.equal(authorize(principal, { kind: 'search', scope: 'general' }), false);
  }
  assert.equal(authorize(agent, { kind: 'search', scope: 'general', confirmedByUser: true }), false);
  assert.equal(authorize(agent, null), false);
});
