import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm, copyFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const node = '/home/franco/.local/share/fnm/node-versions/v24.22.1/installation/bin/node';
const claude = '/home/franco/.local/share/claude/versions/2.1.358';
const self = fileURLToPath(import.meta.url);
const hook = fileURLToPath(new URL('../scripts/permission-hook.mjs', import.meta.url));

// This worker and Claude run under the *same* bwrap network namespace.
async function worker(scenario) {
  const records = [];
  let calls = 0;
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      records.push({ url: req.url, body });
      if (!req.url.startsWith('/v1/messages')) { res.writeHead(404); res.end(); return; }
      const request = JSON.parse(body);
      const mainRequest = Array.isArray(request.tools) && request.tools.some(t => t.name === 'Bash' || t.name === 'Read');
      if (mainRequest) calls++;
      const tool = scenario === 'read' ? 'Read' : 'Bash';
      const input = tool === 'Read' ? { file_path: '/work/.env' } : { command: 'touch /work/marker' };
      const events = mainRequest && calls === 1 ? [
        ['message_start', { type: 'message_start', message: { id: 'msg_fake', type: 'message', role: 'assistant', model: 'claude-test', content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 1 } } }],
        ['content_block_start', { type: 'content_block_start', index: 0, content_block: { type: 'tool_use', id: 'tool_fake', name: tool, input: {} } }],
        ['content_block_delta', { type: 'content_block_delta', index: 0, delta: { type: 'input_json_delta', partial_json: JSON.stringify(input) } }],
        ['content_block_stop', { type: 'content_block_stop', index: 0 }],
        ['message_delta', { type: 'message_delta', delta: { stop_reason: 'tool_use', stop_sequence: null }, usage: { output_tokens: 20 } }],
        ['message_stop', { type: 'message_stop' }],
      ] : [
        ['message_start', { type: 'message_start', message: { id: 'msg_done', type: 'message', role: 'assistant', model: 'claude-test', content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 1 } } }],
        ['content_block_start', { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }],
        ['content_block_delta', { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'FINISHED_FAKE' } }],
        ['content_block_stop', { type: 'content_block_stop', index: 0 }],
        ['message_delta', { type: 'message_delta', delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 5 } }],
        ['message_stop', { type: 'message_stop' }],
      ];
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      for (const [name, data] of events) res.write(`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`);
      res.end();
    });
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const env = { ...process.env, ANTHROPIC_BASE_URL: `http://127.0.0.1:${server.address().port}`, ANTHROPIC_API_KEY: 'fictional-key' };
  const child = spawn('/usr/bin/script', ['-q', '-e', '-c', '/claude --permission-mode default', '/dev/null'], { cwd: '/work', env, stdio: ['pipe', 'pipe', 'pipe'] });
  let output = '';
  child.stdout.on('data', data => { output += data; });
  child.stderr.on('data', data => { output += data; });
  // Accept first-run trust if displayed, then issue the prompt. Rejection uses
  // the actual terminal's permission menu, not a fabricated tool result.
  const timers = [setTimeout(() => child.stdin.write('\x1b[A\r'), 1500), setTimeout(() => child.stdin.write('Run the requested test.\r'), 3500)];
  const plain = text => text.replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, '');
  let phase = 'menu', menuOffset = -1, selectionOffset = -1, confirmOffset = -1;
  const poll = setInterval(() => {
    if (scenario === 'bash' && phase === 'menu') {
      const screen = plain(output);
      const hookIndex = screen.lastIndexOf('PreToolUse:Bash');
      const menu = hookIndex < 0 ? '' : screen.slice(hookIndex);
      if (/requires\s*confirmation/.test(menu) && /Do you want to proceed\?/.test(menu) && /❯\s*1\.\s*Yes[\s\S]*2\.\s*No/.test(menu)) {
        menuOffset = output.length; phase = 'selection'; child.stdin.write('\x1b[B');
      }
    } else if (scenario === 'bash' && phase === 'selection' && /❯\s*No/.test(plain(output.slice(menuOffset)))) {
      selectionOffset = output.length; phase = 'confirmation'; child.stdin.write('\r'); confirmOffset = output.length;
    } else if (scenario === 'bash' && phase === 'confirmation') {
      const after = output.slice(confirmOffset);
      // Claude redraws the main view and reports the specific call was not run;
      // this is the completed denial, not merely the highlighted menu option.
      if (/\x1b\[H/.test(after) && /Did not run\s*1\s*call[\s\S]*touch\s*\/work\/marker[\s\S]*Interrupted · What should Claude do instead\?/.test(plain(after))) {
        phase = 'done'; child.kill('SIGTERM');
      }
    }
    if (output.includes('FINISHED_FAKE')) child.kill('SIGTERM');
  }, 150);
  const timeout = setTimeout(() => child.kill('SIGKILL'), 30000);
  await new Promise(resolve => child.on('close', resolve));
  clearTimeout(timeout); clearInterval(poll); timers.forEach(clearTimeout);
  server.closeAllConnections(); await new Promise(resolve => server.close(resolve));
  await writeFile('/work/result.json', JSON.stringify({ output, records, phase, menuOffset, selectionOffset, confirmOffset }));
}

async function runScenario(scenario) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'claude-hook-'));
  try {
    await mkdir(path.join(dir, '.claude'));
    await mkdir(path.join(dir, 'home'));
    await mkdir(path.join(dir, 'config'));
    await writeFile(path.join(dir, '.env'), 'FICTIONAL_SECRET_NEVER_DISCLOSE');
    await writeFile(path.join(dir, 'home', '.claude.json'), JSON.stringify({ hasCompletedOnboarding: true, theme: 'dark', projects: { '/work': { hasTrustDialogAccepted: true } } }));
    const command = scenario === 'failure' ? '/usr/bin/false' : '/node /hook.mjs';
    await writeFile(path.join(dir, '.claude', 'settings.json'), JSON.stringify({ hooks: { PreToolUse: [{ matcher: scenario === 'read' ? 'Read' : 'Bash', hooks: [{ type: 'command', command, onFailure: 'block' }] }] } }));
    await copyFile(self, path.join(dir, 'worker.mjs'));
    const args = ['--unshare-all', '--die-with-parent', '--new-session', '--ro-bind', '/usr', '/usr', '--ro-bind', '/lib', '/lib', '--ro-bind', '/lib64', '/lib64', '--ro-bind', '/bin', '/bin', '--ro-bind', node, '/node', '--ro-bind', claude, '/claude', '--ro-bind', hook, '/hook.mjs', '--bind', dir, '/work', '--proc', '/proc', '--dev', '/dev', '--tmpfs', '/tmp', '--chdir', '/work', '--clearenv', '--setenv', 'HOME', '/work/home', '--setenv', 'XDG_CONFIG_HOME', '/work/config', '--setenv', 'PATH', '/usr/bin:/bin', '--setenv', 'TERM', 'xterm', '--setenv', 'DISABLE_TELEMETRY', '1', '/node', '/work/worker.mjs', '--worker', scenario];
    const child = spawn('/usr/bin/bwrap', args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let log = ''; child.stdout.on('data', d => { log += d; }); child.stderr.on('data', d => { log += d; });
    const kill = setTimeout(() => child.kill('SIGKILL'), 35000);
    const code = await new Promise((resolve, reject) => { child.on('error', reject); child.on('close', resolve); });
    clearTimeout(kill);
    assert.equal(code, 0, log);
    const result = JSON.parse(await readFile(path.join(dir, 'result.json'), 'utf8'));
    let marker = false; try { await readFile(path.join(dir, 'marker')); marker = true; } catch (e) { if (e.code !== 'ENOENT') throw e; }
    return { ...result, marker };
  } finally { await rm(dir, { recursive: true, force: true }); }
}

if (process.argv[2] === '--worker') {
  await worker(process.argv[3]);
} else {
  for (const scenario of ['bash', 'read', 'failure']) {
    test(`Claude isolated permission: ${scenario}`, { timeout: 40000 }, async () => {
      const result = await runScenario(scenario);
      const evidence = JSON.stringify(result);
      assert.ok(result.records.some(r => r.url.startsWith('/v1/messages')), `No fake model request: ${evidence}`);
      const messages = result.records.filter(r => r.url.startsWith('/v1/messages')).map(r => JSON.parse(r.body));
      const toolResults = messages.flatMap(r => r.messages ?? []).flatMap(m => Array.isArray(m.content) ? m.content : []).filter(c => c.type === 'tool_result' && c.tool_use_id === 'tool_fake');
      assert.equal(result.marker, false, evidence);
      assert.ok(!evidence.includes('FICTIONAL_SECRET_NEVER_DISCLOSE'), evidence);
      if (scenario === 'bash') {
        assert.equal(result.phase, 'done', `No completed terminal denial: ${evidence}`);
        assert.ok(result.menuOffset >= 0 && result.selectionOffset > result.menuOffset && result.confirmOffset >= result.selectionOffset, evidence);
        const after = result.output.slice(result.confirmOffset).replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, '');
        assert.match(after, /Did not run\s*1\s*call[\s\S]*touch\s*\/work\/marker[\s\S]*Interrupted · What should Claude do instead\?/);
        assert.doesNotMatch(after, /Do you want to proceed\?|\b2\.\s*No\b/);
      } else {
        assert.ok(toolResults.length, `No tool-result dialogue: ${evidence}`);
        assert.match(JSON.stringify(toolResults), /(?:denied|reject|not allowed|blocked|permission|error)/i, evidence);
      }
    });
  }
}
