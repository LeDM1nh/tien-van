// Whole-sentence Vietnamese using the browser's own on-device translator (Chrome's Translator API).
// Free, private (runs on the device) and needs no server. Other browsers don't have it; the app then
// shows the rough rule-based translation from structure.ts, clearly labelled as approximate.

type Availability = 'unavailable' | 'downloadable' | 'downloading' | 'available';
interface BrowserTranslator {
  translate(text: string): Promise<string>;
}
interface TranslatorStatic {
  availability(o: { sourceLanguage: string; targetLanguage: string }): Promise<Availability>;
  create(o: {
    sourceLanguage: string;
    targetLanguage: string;
    monitor?: (m: EventTarget) => void;
  }): Promise<BrowserTranslator>;
}

const PAIR = { sourceLanguage: 'zh', targetLanguage: 'vi' };

function api(): TranslatorStatic | null {
  const t = (globalThis as unknown as { Translator?: TranslatorStatic }).Translator;
  return t && typeof t.availability === 'function' ? t : null;
}

export type MtState = 'unsupported' | Availability;

export async function machineTranslationState(): Promise<MtState> {
  const t = api();
  if (!t) return 'unsupported';
  try {
    return await t.availability(PAIR);
  } catch {
    return 'unavailable';
  }
}

let instance: Promise<BrowserTranslator> | null = null;
const cache = new Map<string, string>();

/**
 * Create the translator. When the language pack still has to be downloaded, Chrome requires this
 * to be called from a click, so call it from a button handler the first time.
 */
export function prepareTranslator(onProgress?: (fraction: number) => void): Promise<BrowserTranslator> {
  const t = api();
  if (!t) return Promise.reject(new Error('unsupported'));
  if (!instance) {
    instance = t
      .create({
        ...PAIR,
        monitor: (m) =>
          m.addEventListener('downloadprogress', (e) => onProgress?.((e as unknown as { loaded: number }).loaded)),
      })
      .catch((e) => {
        instance = null;
        throw e;
      });
  }
  return instance;
}

export function translatorReady(): boolean {
  return instance !== null;
}

export async function translateZhVi(text: string): Promise<string> {
  const hit = cache.get(text);
  if (hit !== undefined) return hit;
  const tr = await prepareTranslator();
  const out = (await tr.translate(text)).trim();
  cache.set(text, out);
  return out;
}
