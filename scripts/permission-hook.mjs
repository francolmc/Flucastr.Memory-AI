#!/usr/bin/env node
import { realpath, stat } from 'node:fs/promises';
import path from 'node:path';

const deny = () => ({
  hookSpecificOutput: {
    hookEventName: 'PreToolUse',
    permissionDecision: 'deny',
  },
});
const ask = () => ({
  hookSpecificOutput: {
    hookEventName: 'PreToolUse',
    permissionDecision: 'ask',
  },
});

const sensitiveName = (name) => {
  const lower = name.toLowerCase();
  if (lower === '.env.example') return false;
  return lower === '.env' || lower.startsWith('.env.') ||
    ['.ssh', '.aws', 'credentials', 'credentials.json', 'id_rsa', 'id_dsa', 'id_ed25519'].includes(lower) ||
    lower.endsWith('.pem') || lower.endsWith('.key');
};

async function isSensitive(filePath) {
  const requested = path.isAbsolute(filePath) ? filePath : `${process.cwd()}${path.sep}${filePath}`;
  if (requested.split(path.sep).some(sensitiveName)) return true;
  const resolved = await realpath(filePath);
  return resolved.split(path.sep).some(sensitiveName);
}

async function decide(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input) || typeof input.tool_name !== 'string') return deny();
  if (input.tool_name === 'Bash') {
    const toolInput = input.tool_input;
    if (!toolInput || typeof toolInput !== 'object' || Array.isArray(toolInput) ||
        typeof toolInput.command !== 'string' || !toolInput.command.trim()) return deny();
    return input.permission_mode === 'default' ? ask() : deny();
  }
  if (!['Read', 'Grep', 'Glob'].includes(input.tool_name)) return deny();
  const toolInput = input.tool_input;
  if (!toolInput || typeof toolInput !== 'object' || Array.isArray(toolInput)) return deny();
  const filePath = input.tool_name === 'Read' ? toolInput.file_path : toolInput.path;
  if (typeof filePath !== 'string' || filePath.length === 0) return deny();
  if (await isSensitive(filePath)) return deny();
  const details = await stat(await realpath(filePath));
  if (!details.isFile()) return deny();
  return null;
}

try {
  let raw = '';
  for await (const chunk of process.stdin) raw += chunk;
  const input = JSON.parse(raw);
  const result = await decide(input);
  if (result) process.stdout.write(`${JSON.stringify(result)}\n`);
} catch {
  process.stdout.write(`${JSON.stringify(deny())}\n`);
}
