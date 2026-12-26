import { postF03, RemoteHttpError } from './http-client.js';
import { resolveProjectScope } from './project-scope.js';

export interface DiagnosticResult {
  configuration: 'valid' | 'missing' | 'invalid';
  scope: string | 'unavailable' | 'invalid';
  connection: 'not-tested' | 'connected' | 'unavailable';
  authentication: 'not-tested' | 'accepted' | 'rejected' | 'access-denied' | 'unknown';
}

export async function diagnose(env: NodeJS.ProcessEnv = process.env): Promise<{ result: DiagnosticResult; exitCode: number }> {
  const result: DiagnosticResult = { configuration: 'valid', scope: 'unavailable', connection: 'not-tested', authentication: 'not-tested' };
  const url = env.MEM_URL, token = env.MEM_TOKEN;
  if (!url || !token) { result.configuration = 'missing'; return { result, exitCode: 1 }; }
  try {
    const parsed = new URL(url);
    if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password || parsed.search || parsed.hash || parsed.pathname !== '/' || !/^[A-Za-z0-9._~-]+$/.test(token)) throw new Error();
  } catch { result.configuration = 'invalid'; return { result, exitCode: 2 }; }
  let scope: string;
  try { scope = resolveProjectScope(); }
  catch (error) {
    result.scope = error instanceof Error && error.message === 'Project scope configuration invalid.' ? 'invalid' : 'unavailable';
    return { result, exitCode: 2 };
  }
  // The resolver owns scope validation; only suppress it when it would reveal the credential.
  result.scope = scope.includes(token) ? 'unavailable' : scope;
  try {
    await postF03({ url, token }, '/v1/search', { scope, query: '' });
    result.connection = 'connected'; result.authentication = 'accepted';
    return { result, exitCode: 0 };
  } catch (error) {
    if (error instanceof RemoteHttpError && error.kind === 'auth') { result.connection = 'connected'; result.authentication = 'rejected'; }
    else if (error instanceof RemoteHttpError && error.kind === 'forbidden') { result.connection = 'connected'; result.authentication = 'access-denied'; }
    else { result.connection = 'unavailable'; result.authentication = 'unknown'; }
    return { result, exitCode: 1 };
  }
}
