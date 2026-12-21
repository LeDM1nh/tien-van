// Express app: thin same-origin API in front of Claude. No story text is logged.
import Anthropic from '@anthropic-ai/sdk';
import express, { type Request, type Response } from 'express';
import { existsSync } from 'node:fs';
import path from 'node:path';
import type { ZodType } from 'zod';
import { AnalyzeRequest, LookupRequest, type ApiError, type ApiErrorCode, type StatusResponse } from '../shared/api.js';
import { OllamaModelMissing, OllamaUnavailable } from './ollama.js';
import { ProviderDataError, ProviderRefusal, validateAnalysis, validateLookup, type Provider } from './provider.js';

export interface AppOptions {
  provider: Provider | null; // null => Claude not configured
  model: string | null;
  providerKind?: 'claude' | 'ollama';
  requestTimeoutMs: number;
  staticDir?: string;
  log?: (line: string) => void;
}

const MESSAGES: Record<ApiErrorCode, string> = {
  not_configured:
    'Chưa bật AI. Có thể dùng miễn phí Ollama trên máy (AI_PROVIDER=ollama) hoặc khóa API Claude, xem README. Từ điển, dịch sát từng từ và ghi chú ngữ pháp vẫn dùng được.',
  bad_request: 'Đoạn văn gửi đi không hợp lệ hoặc quá dài. Hãy chọn một câu ngắn hơn (tối đa 300 ký tự).',
  timeout: 'Claude phản hồi quá lâu nên yêu cầu đã dừng. Hãy thử lại sau ít giây.',
  invalid_provider_data: 'Claude trả về dữ liệu không khớp với câu gốc nên đã bị bỏ qua. Hãy thử lại.',
  auth: 'Khóa API không hợp lệ hoặc đã bị thu hồi. Kiểm tra ANTHROPIC_API_KEY trong file .env.',
  rate_limited: 'Đã vượt giới hạn tốc độ của Anthropic. Đợi một lát rồi thử lại.',
  provider_error: 'Dịch vụ Claude đang gặp lỗi. Hãy thử lại sau.',
  refused: 'Claude từ chối giải thích đoạn này. Hãy thử chọn một câu khác.',
  network: 'Không kết nối được tới Claude. Kiểm tra mạng rồi thử lại.',
  local_unavailable: 'Không kết nối được tới Ollama trên máy. Hãy mở ứng dụng Ollama rồi thử lại.',
  local_model_missing: 'Ollama chưa có mô hình đã chọn. Chạy "ollama pull <tên mô hình>" (xem OLLAMA_MODEL trong .env) rồi thử lại.',
};

const STATUS: Record<ApiErrorCode, number> = {
  not_configured: 503,
  bad_request: 400,
  timeout: 504,
  invalid_provider_data: 502,
  auth: 502,
  rate_limited: 429,
  provider_error: 502,
  refused: 422,
  network: 502,
  local_unavailable: 503,
  local_model_missing: 503,
};

function sendError(res: Response, code: ApiErrorCode) {
  const body: ApiError = { error: { code, messageVi: MESSAGES[code] } };
  res.status(STATUS[code]).json(body);
}

export function classifyError(err: unknown): ApiErrorCode {
  if (err instanceof ProviderDataError) return 'invalid_provider_data';
  if (err instanceof ProviderRefusal) return 'refused';
  if (err instanceof OllamaUnavailable) return 'local_unavailable';
  if (err instanceof OllamaModelMissing) return 'local_model_missing';
  if (err instanceof Anthropic.APIConnectionTimeoutError) return 'timeout';
  if (err instanceof Anthropic.APIUserAbortError) return 'timeout';
  if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) return 'auth';
  if (err instanceof Anthropic.RateLimitError) return 'rate_limited';
  if (err instanceof Anthropic.APIConnectionError) return 'network';
  if (err instanceof Anthropic.APIError) return 'provider_error';
  if (err instanceof Error && err.name === 'AbortError') return 'timeout';
  return 'provider_error';
}

export function createApp(opts: AppOptions) {
  const app = express();
  const log = opts.log ?? ((line: string) => console.log(line));
  app.disable('x-powered-by');
  app.use(express.json({ limit: '32kb' }));

  // Request log without bodies: method, path, status, duration only.
  app.use((req, res, next) => {
    const t0 = Date.now();
    res.on('finish', () => {
      if (req.path.startsWith('/api/')) log(`${req.method} ${req.path} ${res.statusCode} ${Date.now() - t0}ms`);
    });
    next();
  });

  app.get('/api/status', (_req, res) => {
    const body: StatusResponse = {
      configured: !!opts.provider,
      model: opts.provider ? opts.model : null,
      provider: opts.provider ? opts.providerKind ?? 'claude' : null,
    };
    res.json(body);
  });

  function handler<T>(
    schema: ZodType<T>,
    run: (p: Provider, body: T, signal: AbortSignal) => Promise<unknown>,
  ) {
    return async (req: Request, res: Response) => {
      if (!opts.provider) return sendError(res, 'not_configured');
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) return sendError(res, 'bad_request');
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), opts.requestTimeoutMs);
      res.on('close', () => {
        if (!res.writableFinished) ctrl.abort();
      });
      try {
        const result = await run(opts.provider, parsed.data, ctrl.signal);
        if (ctrl.signal.aborted && !res.writableEnded) return sendError(res, 'timeout');
        res.json(result);
      } catch (err) {
        const code: ApiErrorCode = err instanceof BadRequest ? 'bad_request' : ctrl.signal.aborted ? 'timeout' : classifyError(err);
        // Log only the error class, never the excerpt.
        log(`provider error: ${code} (${err instanceof Error ? err.constructor.name : typeof err})`);
        if (!res.headersSent) sendError(res, code);
      } finally {
        clearTimeout(timer);
      }
    };
  }

  app.post(
    '/api/lookup',
    handler(LookupRequest, async (p, body, signal) => {
      if (body.end > body.sentence.length || body.start >= body.end) throw new BadRequest();
      return validateLookup(body, await withAbort(p.lookup(body, signal), signal));
    }),
  );

  app.post(
    '/api/analyze',
    handler(AnalyzeRequest, async (p, body, signal) => validateAnalysis(body, await withAbort(p.analyze(body, signal), signal))),
  );

  app.use('/api', (_req, res) => res.status(404).json({ error: { code: 'bad_request', messageVi: 'Không có API này.' } }));

  // Bad JSON bodies and oversize payloads.
  app.use((err: unknown, _req: Request, res: Response, next: (e?: unknown) => void) => {
    if (err instanceof BadRequest || (err && typeof err === 'object' && 'type' in err)) return sendError(res, 'bad_request');
    next(err);
  });

  if (opts.staticDir && existsSync(opts.staticDir)) {
    const dir = opts.staticDir;
    app.use(express.static(dir, { index: 'index.html' }));
    app.get(/^(?!\/api\/).*/, (_req, res) => res.sendFile(path.join(dir, 'index.html')));
  }
  return app;
}

class BadRequest extends Error {}

/** Reject as soon as the signal aborts even if the provider ignores it. */
function withAbort<T>(p: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) return Promise.reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
    signal.addEventListener('abort', onAbort, { once: true });
    p.then(
      (v) => {
        signal.removeEventListener('abort', onAbort);
        resolve(v);
      },
      (e) => {
        signal.removeEventListener('abort', onAbort);
        reject(e);
      },
    );
  });
}
