// Entry point: `npm start` (serves the built app) and `npm run dev:api`.
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { createOllamaProvider } from './ollama.js';
import { createClaudeProvider, type Provider } from './provider.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const envFile = path.join(root, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

const HOST = process.env.HOST ?? '127.0.0.1';
const PORT = Number(process.env.PORT ?? 8787);
const MODEL = (process.env.CLAUDE_MODEL ?? '').trim() || 'claude-opus-5-5';
const AI_PROVIDER = (process.env.AI_PROVIDER ?? '').trim().toLowerCase();
const OLLAMA_MODEL = (process.env.OLLAMA_MODEL ?? '').trim();
const TIMEOUT_MS = Number(process.env.AI_TIMEOUT_MS ?? process.env.CLAUDE_TIMEOUT_MS ?? (AI_PROVIDER === 'ollama' ? 110000 : 45000));
const apiKey = (process.env.ANTHROPIC_API_KEY ?? '').trim();

let provider: Provider | null = null;
let model: string | null = null;
let providerKind: 'claude' | 'ollama' = 'claude';
if (process.env.TIEN_VAN_FAKE_PROVIDER === '1') {
  // Test-only canned provider used by the end-to-end checks. Never calls the network.
  const { createFakeProvider } = await import('./fakeProvider.js');
  provider = createFakeProvider();
  model = 'fake-provider (test)';
} else if (AI_PROVIDER === 'ollama') {
  if (!OLLAMA_MODEL) console.warn('AI_PROVIDER=ollama nhưng chưa đặt OLLAMA_MODEL trong .env — AI đang tắt.');
  else {
    provider = createOllamaProvider({ model: OLLAMA_MODEL, timeoutMs: TIMEOUT_MS });
    model = OLLAMA_MODEL;
    providerKind = 'ollama';
  }
} else if (apiKey) {
  provider = createClaudeProvider({
    apiKey,
    model: MODEL,
    timeoutMs: TIMEOUT_MS,
    fallbacks: (process.env.CLAUDE_FALLBACKS ?? 'on') !== 'off',
  });
  model = MODEL;
}

const app = createApp({ provider, model, providerKind, requestTimeoutMs: TIMEOUT_MS + 5000, staticDir: path.join(root, 'dist') });

if (HOST !== '127.0.0.1' && HOST !== 'localhost' && HOST !== '::1') {
  console.warn(`Cảnh báo: máy chủ đang mở trên ${HOST}, không chỉ localhost.`);
}
app.listen(PORT, HOST, () => {
  const ui = existsSync(path.join(root, 'dist', 'index.html')) ? `http://${HOST}:${PORT}` : 'http://127.0.0.1:5173 (npm run dev)';
  console.log(`Tiên Văn API: http://${HOST}:${PORT}  |  Giao diện: ${ui}`);
  console.log(
    provider
      ? `AI: ${providerKind === 'ollama' ? 'Ollama trên máy' : 'Claude'} (${model})`
      : 'AI: tắt — đang dùng từ điển và ghi chú ngữ pháp offline. Xem README để bật Ollama (miễn phí) hoặc Claude.',
  );
});
