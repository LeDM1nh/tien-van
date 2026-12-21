// Sino-Vietnamese (Hán Việt) readings, loaded on first use.
// Data: hanviet-pinyin-words (MIT). The data is keyed by traditional characters, so simplified
// text is converted with opencc-js (cn → t) first.
type Conv = (s: string) => string;
type GetHV = (word: string, pinyin: string[]) => string;

let loader: Promise<{ conv: Conv; get: GetHV }> | null = null;
let ready: { conv: Conv; get: GetHV } | null = null;
function load() {
  if (!loader) {
    loader = Promise.all([import('opencc-js/cn2t'), import('hanviet-pinyin-words')]).then(([cc, hv]) => {
      ready = {
        conv: (cc as unknown as { Converter: (o: { from: string; to: string }) => Conv }).Converter({ from: 'cn', to: 't' }),
        get: (hv as unknown as { getHanviet: GetHV }).getHanviet,
      };
      return ready;
    });
  }
  return loader;
}

/** Start loading the Hán Việt data; resolves when hanVietSync can answer. */
export function loadHanViet(): Promise<void> {
  return load().then(() => undefined);
}

const TONE: Record<string, [string, number]> = {};
for (const [marks, base] of [
  ['āáǎà', 'a'],
  ['ēéěè', 'e'],
  ['īíǐì', 'i'],
  ['ōóǒò', 'o'],
  ['ūúǔù', 'u'],
  ['ǖǘǚǜ', 'ü'],
] as const) {
  [...marks].forEach((c, i) => (TONE[c] = [base, i + 1]));
}

/** "liàn" → "lian4"; "le" → "le5"; "lǜ" → "lv4" */
export function toNumbered(syl: string): string {
  let tone = 5;
  let out = '';
  for (const c of syl.toLowerCase()) {
    const m = TONE[c];
    if (m) {
      out += m[0];
      tone = m[1];
    } else out += c;
  }
  return out.replace(/ü/g, 'v') + tone;
}

const cache = new Map<string, string>();
export async function hanViet(term: string, syllables: string[]): Promise<string> {
  try {
    await load();
    return hanVietSync(term, syllables) ?? '';
  } catch {
    return '';
  }
}

/** Same as hanViet, but synchronous: null until loadHanViet() has finished. */
export function hanVietSync(term: string, syllables: string[]): string | null {
  if (!ready) return null;
  const key = `${term}|${syllables.join(' ')}`;
  if (cache.has(key)) return cache.get(key)!;
  try {
    const { conv, get } = ready;
    const han = [...term].filter((c) => /\p{Script=Han}/u.test(c)).join('');
    const trad = conv(han);
    if ([...trad].length !== syllables.length) return '';
    // " | " separates the readings of ONE syllable: "phán đoạn | đoán" (判断) and "thi | thí công" (施工)
    // → first reading of each syllable; "hành, hạnh" → "hành"; "_" = unknown character.
    const numbered = syllables.map(toNumbered);
    let raw = get(trad, numbered);
    // The data spells ü as v for some characters (綠 lv4) and as u: for others (女 nu:3).
    if (/(^|\s)_(\s|$)/.test(raw) && numbered.some((n) => n.includes('v'))) {
      const alt = get(trad, numbered.map((n) => n.replace(/v/g, 'u:'))).split(' ');
      const first = raw.split(' ');
      if (alt.length === first.length) raw = first.map((x, i) => (x === '_' ? alt[i] : x)).join(' ');
    }
    const result = raw
      .replace(/\s*\|\s*/g, '|')
      .replace(/(,\s*[^\s,|]+)+/g, '')
      .split(/\s+/)
      .map((w) => w.split('|')[0])
      .filter((w) => w && w !== '_')
      .join(' ');
    cache.set(key, result);
    return result;
  } catch {
    return '';
  }
}

/** "tôn ngộ không" → "Tôn Ngộ Không" (for names). */
export function titleCase(s: string): string {
  return s.replace(/(^|\s)(\p{L})/gu, (_m, sp: string, c: string) => sp + c.toUpperCase());
}
