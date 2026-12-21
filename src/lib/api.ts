// Browser client for the local API: debounce-friendly, dedupes in-flight requests, caches results.
import type { AnalysisResult, AnalyzeRequest, ApiError, LookupRequest, LookupResult, StatusResponse } from '../../shared/api';
import { cacheGet, cachePut } from './db';

export class ApiFailure extends Error {
  constructor(
    public code: string,
    public messageVi: string,
  ) {
    super(messageVi);
  }
}

const CLIENT_TIMEOUT_MS = 130_000; // local models can be slow
const inflight = new Map<string, Promise<unknown>>();
const memory = new Map<string, unknown>();

export async function fetchStatus(): Promise<StatusResponse> {
  try {
    const r = await fetch('/api/status');
    if (!r.ok) throw new Error();
    return (await r.json()) as StatusResponse;
  } catch {
    return { configured: false, model: null, provider: null };
  }
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), CLIENT_TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
  } catch (e) {
    if (ctrl.signal.aborted) throw new ApiFailure('timeout', 'Yêu cầu quá thời gian chờ. Hãy thử lại.');
    throw new ApiFailure('network', 'Không kết nối được tới máy chủ Tiên Văn. Kiểm tra máy chủ (npm start) còn chạy không.');
  } finally {
    clearTimeout(timer);
  }
  let data: unknown;
  try {
    data = await res.json();
  } catch {
    throw new ApiFailure('invalid_provider_data', 'Máy chủ trả về dữ liệu không đọc được.');
  }
  if (!res.ok) {
    const err = (data as ApiError).error;
    throw new ApiFailure(err?.code ?? 'provider_error', err?.messageVi ?? 'Có lỗi xảy ra. Hãy thử lại.');
  }
  return data as T;
}

function keyOf(kind: string, body: unknown): string {
  return `${kind}:${JSON.stringify(body)}`;
}

async function cached<T>(kind: string, path: string, body: unknown, validate: (v: T) => boolean): Promise<T> {
  const key = keyOf(kind, body);
  if (memory.has(key)) return memory.get(key) as T;
  const pending = inflight.get(key);
  if (pending) return pending as Promise<T>;
  const p = (async () => {
    const stored = await cacheGet<T>(key).catch(() => undefined);
    if (stored && validate(stored)) {
      memory.set(key, stored);
      return stored;
    }
    const fresh = await post<T>(path, body);
    if (!validate(fresh)) throw new ApiFailure('invalid_provider_data', 'Dữ liệu trả về không hợp lệ.');
    memory.set(key, fresh);
    await cachePut(key, fresh).catch(() => undefined);
    return fresh;
  })();
  inflight.set(key, p);
  try {
    return await p;
  } finally {
    inflight.delete(key);
  }
}

export function lookup(req: LookupRequest): Promise<LookupResult> {
  return cached<LookupResult>('lookup', '/api/lookup', req, (v) => {
    const u = v?.unit;
    return !!u && req.sentence.slice(u.start, u.end) === u.text && typeof v.meaningVi === 'string';
  });
}

export function analyze(req: AnalyzeRequest): Promise<AnalysisResult> {
  return cached<AnalysisResult>('analyze', '/api/analyze', req, (v) => {
    if (!v || v.sentence !== req.sentence) return false;
    return v.phrases.every((p) => p.ranges.every(([s, e]) => s >= 0 && e <= req.sentence.length && s < e));
  });
}
