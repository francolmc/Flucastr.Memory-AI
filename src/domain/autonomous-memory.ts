import { validateMemoryInput, type MemoryInput } from './memory.js';

const MAX_TEXT_BYTES = 2000;
// Heuristic indicators only: this deliberately does not claim to identify every secret.
const syntheticCredentialIndicators = [
  /\b(?:password|passwd|pwd|token|secret)\s*[:=]\s*\S+/i,
  /\bbearer\s+[A-Za-z0-9._~+/-]+=*/i,
  /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/i,
];

export function prepareAutonomousMemory(value: unknown, now = new Date()): MemoryInput | undefined {
  if (!validateMemoryInput(value)) return undefined;
  if (Buffer.byteLength(value.text, 'utf8') > MAX_TEXT_BYTES || /[\r\n]/.test(value.text)) return undefined;
  if (syntheticCredentialIndicators.some(pattern => pattern.test(value.text))) return undefined;
  return { ...value, origin: 'memory-ai-autonomous', date: now.toISOString().slice(0, 10) };
}
