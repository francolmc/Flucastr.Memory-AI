import { loadRecentContext } from './recent-context.mjs';
import { renderMemoryPolicy } from './memory-policy.mjs';

export function createPiMemoryExtension({ scope, env = process.env } = {}) {
  return pi => {
    let pendingContext = '';
    let sessionCwd;
    pi.on('session_start', async (_event, context) => {
      sessionCwd = context.cwd;
      const result = await loadRecentContext({ cwd: context.cwd, scope, env: { ...env, MEM_AGENT: env.MEM_AGENT || 'pi' } });
      pendingContext = result.context;
      try {
        context.ui?.notify?.({ loaded: 'Memoria: cargada', empty: 'Memoria: sin recuerdos', unavailable: 'Memoria: no disponible' }[result.status], 'info');
      } catch {
        // A missing or failing UI must never interrupt Pi startup.
      }
    });
    pi.on('before_agent_start', async event => {
      const content = pendingContext;
      pendingContext = '';
      const systemPrompt = [event.systemPrompt, renderMemoryPolicy({ cwd: sessionCwd, scope, env })].filter(Boolean).join('\n\n');
      return {
        systemPrompt,
        ...(content ? { message: { customType: 'flucastr-memory', content, display: false } } : {}),
      };
    });
  };
}

export default createPiMemoryExtension();
