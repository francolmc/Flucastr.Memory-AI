import { validMemoryScope } from './memory.js';

export type Principal =
  | { kind: 'privileged' }
  | { kind: 'agent'; projectScope: string; enabled: boolean };

export type Operation =
  | { kind: 'search' | 'recent'; scope: string }
  | { kind: 'autonomous-save'; scope: string; type: 'decision' | 'learning' | 'resolved-blocker' | 'rule' }
  | { kind: 'save' | 'forget' | 'replace' | 'markConflict' };

const exactObject = (value: unknown, keys: readonly string[]): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value) &&
  Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));

function validPrincipal(value: unknown): value is Principal {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const principal = value as Record<string, unknown>;
  if (principal.kind === 'privileged') return exactObject(value, ['kind']);
  return principal.kind === 'agent' && exactObject(value, ['kind', 'projectScope', 'enabled']) &&
    typeof principal.projectScope === 'string' && principal.projectScope.startsWith('project:') &&
    principal.projectScope.length > 'project:'.length && principal.projectScope.trim() === principal.projectScope &&
    validMemoryScope(principal.projectScope) && typeof principal.enabled === 'boolean';
}

function validOperation(value: unknown): value is Operation {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const operation = value as Record<string, unknown>;
  if (operation.kind === 'search' || operation.kind === 'recent') {
    return exactObject(value, ['kind', 'scope']) && typeof operation.scope === 'string' && validMemoryScope(operation.scope);
  }
  if (operation.kind === 'autonomous-save') {
    return exactObject(value, ['kind', 'scope', 'type']) && typeof operation.scope === 'string' &&
      validMemoryScope(operation.scope) && ['decision', 'learning', 'resolved-blocker', 'rule'].includes(operation.type as string);
  }
  return ['save', 'forget', 'replace', 'markConflict'].includes(operation.kind as string) && exactObject(value, ['kind']);
}

/** Deterministic policy only; callers must supply principal/configuration from trusted server state. */
export function authorize(principal: unknown, operation: unknown): boolean {
  if (!validPrincipal(principal) || !validOperation(operation)) return false;
  if (operation.kind === 'autonomous-save') return false;
  if (principal.kind === 'privileged') return true;
  if (operation.kind === 'search' || operation.kind === 'recent') {
    return operation.scope === 'general' || operation.scope === principal.projectScope;
  }
  return false;
}
