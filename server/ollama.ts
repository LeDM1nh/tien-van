// Optional free, offline AI: a model running in Ollama on this computer (https://ollama.com).
// Same prompts, schemas and validation as the Claude provider; only the transport differs.
// The endpoint is fixed to the local Ollama server, so story text never leaves the machine.
import { z } from 'zod';
import { AnalysisOutput, buildAnalyzePrompt, buildLookupPrompt, LookupOutput, ProviderDataError, SYSTEM, type Provider } from './provider.js';

export const OLLAMA_URL = 'http://127.0.0.1:11434/api/chat';

export class OllamaUnavailable extends Error {}
export class OllamaModelMissing extends Error {}

export interface OllamaOptions {
  model: string;
  timeoutMs: number;
  /** Test hook. */
  fetch?: typeof fetch;
}

export function createOllamaProvider(opts: OllamaOptions): Provider {
  const doFetch = opts.fetch ?? fetch;

  async function call<T extends z.ZodType>(schema: T, prompt: string, signal: AbortSignal): Promise<z.infer<T>> {
    const timeout = AbortSignal.timeout(opts.timeoutMs);
    let res: Response;
    try {
      res = await doFetch(OLLAMA_URL, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          model: opts.model,
          stream: false,
          think: false,
          format: z.toJSONSchema(schema),
          options: { temperature: 0.2 },
          messages: [
            { role: 'system', content: `${SYSTEM}\nReply with JSON only, matching the requested schema.` },
            { role: 'user', content: prompt },
          ],
        }),
        signal: AbortSignal.any([signal, timeout]),
      });
    } catch (e) {
      if (signal.aborted || timeout.aborted) throw Object.assign(new Error('aborted'), { name: 'AbortError' });
      throw new OllamaUnavailable(e instanceof Error ? e.message : 'connect failed');
    }
    if (res.status === 404) throw new OllamaModelMissing(opts.model);
    if (!res.ok) throw new ProviderDataError(`ollama http ${res.status}`);
    const body = (await res.json()) as { message?: { content?: string } };
    const text = body.message?.content ?? '';
    try {
      return JSON.parse(text) as z.infer<T>;
    } catch {
      throw new ProviderDataError('ollama returned non-JSON');
    }
  }

  return {
    lookup: (req, signal) => call(LookupOutput, buildLookupPrompt(req), signal),
    analyze: (req, signal) => call(AnalysisOutput, buildAnalyzePrompt(req), signal),
  };
}
