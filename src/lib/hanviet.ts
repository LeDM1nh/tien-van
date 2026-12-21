// Sino-Vietnamese (Hán Việt) readings, loaded on first use.
// Data: hanviet-pinyin-words (MIT). The data is keyed by traditional characters, so simplified
// text is converted with opencc-js (cn → t) first.
type Conv = (s: string) => string;
type GetHV = (word: string, pinyin: string[]) => string;

let loader: Promise<{ conv: Conv; get: GetHV }> | null = null;
function load() {
  if (!loader) {
    loader = Promise.all([import('opencc-js/cn2t'), import('hanviet-pinyin-words')]).then(([cc, hv]) => ({
      conv: (cc as unknown as { Converter: (o: { from: string; to: string }) => Conv }).Converter({ from: 'cn', to: 't' }),
      get: (hv as unknown as { getHanviet: GetHV }).getHanviet,
    }));
  }
  return loader;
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
  const key = `${term}|${syllables.join(' ')}`;
  if (cache.has(key)) return cache.get(key)!;
  try {
    const { conv, get } = await load();
    const han = [...term].filter((c) => /\p{Script=Han}/u.test(c)).join('');
    const trad = conv(han);
    if ([...trad].length !== syllables.length) return '';
    // "phán đoạn | đoán" → first reading; "hành, hạnh" → "hành"; "_" = unknown character.
    const result = get(trad, syllables.map(toNumbered))
      .split(' | ')[0]
      .replace(/(,\s*[^\s,|]+)+/g, '')
      .split(/\s+/)
      .filter((w) => w && w !== '_')
      .join(' ');
    cache.set(key, result);
    return result;
  } catch {
    return '';
  }
}
