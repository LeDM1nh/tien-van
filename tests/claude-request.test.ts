// @vitest-environment node
// Checks the exact request the official SDK sends, using a stubbed transport (no network, no key).
import { describe, expect, it } from 'vitest';
import { createClaudeProvider } from '../server/provider';

function stubFetch(responseJson: unknown, capture: { url?: string; body?: any; headers?: Headers }) {
  return (async (url: string | URL | Request, init?: RequestInit) => {
    capture.url = String(url);
    capture.body = JSON.parse(String(init?.body));
    capture.headers = new Headers(init?.headers as HeadersInit);
    return new Response(
      JSON.stringify({
        id: 'msg_test',
        type: 'message',
        role: 'assistant',
        model: capture.body.model,
        content: [{ type: 'text', text: JSON.stringify(responseJson) }],
        stop_reason: 'end_turn',
        stop_sequence: null,
        usage: { input_tokens: 10, output_tokens: 10 },
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
  }) as typeof fetch;
}

describe('Claude request shape', () => {
  it('sends a structured-output lookup to the fixed Anthropic endpoint and parses the reply', async () => {
    const cap: { url?: string; body?: any; headers?: Headers } = {};
    const provider = createClaudeProvider({
      apiKey: 'sk-ant-test',
      model: 'claude-opus-5-5',
      timeoutMs: 5000,
      fallbacks: true,
      fetch: stubFetch({ unit: '修炼', pinyin: 'xiūliàn', meaning_vi: 'tu luyện', role_vi: 'động từ' }, cap),
    });
    const out = await provider.lookup({ sentence: '他在山洞里修炼。', start: 5, end: 6, context: '林风是弟子。' }, new AbortController().signal);
    expect(out.meaning_vi).toBe('tu luyện');
    expect(cap.url).toMatch(/^https:\/\/api\.anthropic\.com\/v1\/messages/);
    // This SDK release sends the API key as a Bearer credential.
    expect(cap.headers?.get('authorization')).toBe('Bearer sk-ant-test');
    expect(cap.headers?.get('anthropic-beta')).toContain('server-side-fallback-2026-07-01');
    expect(cap.body.model).toBe('claude-opus-5-5');
    expect(cap.body.fallbacks).toBe('default');
    expect(cap.body.output_config.effort).toBe('low');
    expect(cap.body.output_config.format.type).toBe('json_schema');
    expect(cap.body.thinking).toBeUndefined();
    expect(cap.body.messages[0].content).toContain('<excerpt>\n他在山洞里修炼。\n</excerpt>');
    expect(cap.body.system).toMatch(/untrusted/);
  });

  it('omits fallbacks when disabled and uses medium effort for analysis', async () => {
    const cap: { url?: string; body?: any; headers?: Headers } = {};
    const provider = createClaudeProvider({
      apiKey: 'k',
      model: 'claude-opus-5-5',
      timeoutMs: 5000,
      fallbacks: false,
      fetch: stubFetch({ translation_vi: 'x', segments: [], phrases: [], notes: [] }, cap),
    });
    await provider.analyze({ sentence: '他走了。' }, new AbortController().signal);
    expect(cap.body.fallbacks).toBeUndefined();
    expect(cap.headers?.get('anthropic-beta') ?? '').not.toContain('server-side-fallback');
    expect(cap.body.output_config.effort).toBe('medium');
  });
});
