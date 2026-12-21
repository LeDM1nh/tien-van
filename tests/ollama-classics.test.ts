// @vitest-environment node
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { classifyError } from '../server/app';
import { createOllamaProvider, OLLAMA_URL } from '../server/ollama';
import { CLASSICS } from '../shared/classics';

describe('Ollama provider (free local AI)', () => {
  it('sends a schema-constrained chat request to the local Ollama server only', async () => {
    let url = '';
    let body: any;
    const provider = createOllamaProvider({
      model: 'qwen3.5:2b',
      timeoutMs: 5000,
      fetch: (async (u: string, init: RequestInit) => {
        url = String(u);
        body = JSON.parse(String(init.body));
        return new Response(JSON.stringify({ message: { content: JSON.stringify({ unit: '修炼', pinyin: 'xiūliàn', meaning_vi: 'tu luyện', role_vi: 'động từ' }) } }));
      }) as typeof fetch,
    });
    const out = await provider.lookup({ sentence: '他在山洞里修炼。', start: 5, end: 6 }, new AbortController().signal);
    expect(out.meaning_vi).toBe('tu luyện');
    expect(url).toBe(OLLAMA_URL);
    expect(url.startsWith('http://127.0.0.1:11434/')).toBe(true);
    expect(body.model).toBe('qwen3.5:2b');
    expect(body.stream).toBe(false);
    expect(body.format.type).toBe('object');
    expect(Object.keys(body.format.properties)).toEqual(['unit', 'pinyin', 'meaning_vi', 'role_vi']);
    expect(body.messages[0].role).toBe('system');
    expect(body.messages[1].content).toContain('<excerpt>');
  });

  it('maps a closed Ollama and a missing model to clear errors', async () => {
    const down = createOllamaProvider({ model: 'm', timeoutMs: 5000, fetch: (async () => { throw new TypeError('fetch failed'); }) as typeof fetch });
    const err1 = await down.analyze({ sentence: '你好。' }, new AbortController().signal).catch((e) => e);
    expect(classifyError(err1)).toBe('local_unavailable');
    const missing = createOllamaProvider({ model: 'm', timeoutMs: 5000, fetch: (async () => new Response('{"error":"model not found"}', { status: 404 })) as typeof fetch });
    const err2 = await missing.analyze({ sentence: '你好。' }, new AbortController().signal).catch((e) => e);
    expect(classifyError(err2)).toBe('local_model_missing');
    const junk = createOllamaProvider({ model: 'm', timeoutMs: 5000, fetch: (async () => new Response(JSON.stringify({ message: { content: 'not json' } }))) as typeof fetch });
    const err3 = await junk.analyze({ sentence: '你好。' }, new AbortController().signal).catch((e) => e);
    expect(classifyError(err3)).toBe('invalid_provider_data');
  });
});

describe('classic-novel data files', () => {
  for (const meta of CLASSICS) {
    it(`${meta.id}: complete, simplified and free of Gutenberg branding`, () => {
      const book = JSON.parse(gunzipSync(readFileSync(`public/data/classics/${meta.id}.json.gz`)).toString('utf8'));
      expect(book.id).toBe(meta.id);
      expect(book.chapters).toHaveLength(meta.chapterCount);
      for (const c of book.chapters) {
        expect(c.paragraphs.length).toBeGreaterThan(3);
        expect(Math.max(...c.paragraphs.map((p: string) => p.length))).toBeLessThanOrEqual(600);
      }
      const all = JSON.stringify(book.chapters);
      expect(all).not.toMatch(/Gutenberg/i);
      // Traditional-only characters should be gone after conversion.
      expect((all.match(/[說來們這會為於後與國門話]/g) ?? []).length).toBeLessThan(5);
    });
  }
});
