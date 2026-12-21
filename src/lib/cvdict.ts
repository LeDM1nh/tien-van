// CVDICT: a Chinese → Vietnamese dictionary (~122,000 entries) by Phong Phan, derived from
// CC-CEDICT, licensed CC BY-SA 4.0 (https://github.com/ph0ngp/CVDICT). The file ships unmodified
// (gzipped) in public/data/cvdict/ and is parsed in the browser, so it works offline and on a
// static website with no server.
import { fetchGzipText } from './gz';

export interface DictEntry {
  trad: string;
  simp: string;
  /** Tone-marked pinyin, syllables separated by spaces: "xiū liàn". */
  pinyin: string;
  defs: string[];
}

export interface Dictionary {
  lookup(term: string): DictEntry[];
  has(term: string): boolean;
  hasCommon(term: string): boolean;
  size: number;
}

export const CVDICT_URL = 'data/cvdict/CVDICT.u8.gz';
export const CVDICT_CREDIT = 'CVDICT © Phong Phan, CC BY-SA 4.0, dựa trên CC-CEDICT';

const TONE_MARKS: Record<string, string[]> = {
  a: ['ā', 'á', 'ǎ', 'à'],
  e: ['ē', 'é', 'ě', 'è'],
  i: ['ī', 'í', 'ǐ', 'ì'],
  o: ['ō', 'ó', 'ǒ', 'ò'],
  u: ['ū', 'ú', 'ǔ', 'ù'],
  ü: ['ǖ', 'ǘ', 'ǚ', 'ǜ'],
};

/** "lu:4" → "lǜ", "xiu1" → "xiū", "le5" → "le". Non-syllables pass through unchanged. */
export function syllableToMarks(numbered: string): string {
  const m = /^([a-zA-Zü:]+?)([1-5])$/.exec(numbered);
  const base = (m ? m[1] : numbered).replace(/u:|v/g, 'ü').replace(/U:|V/g, 'Ü');
  if (!m) return base;
  const tone = Number(m[2]);
  if (tone === 5) return base;
  const lower = base.toLowerCase();
  // Rule: a or e takes the mark; in "ou" the o does; otherwise the last vowel.
  let idx = lower.search(/[ae]/);
  if (idx < 0) idx = lower.indexOf('ou');
  if (idx < 0) {
    for (let i = lower.length - 1; i >= 0; i--) {
      if ('aeiouü'.includes(lower[i])) {
        idx = i;
        break;
      }
    }
  }
  if (idx < 0) return base;
  const v = lower[idx];
  let marked = TONE_MARKS[v]?.[tone - 1] ?? v;
  if (base[idx] !== lower[idx]) marked = marked.toUpperCase();
  return base.slice(0, idx) + marked + base.slice(idx + 1);
}

export function pinyinToMarks(numbered: string): string {
  return numbered
    .split(' ')
    .map((s) => syllableToMarks(s))
    .join(' ');
}

/** Cross-references like 瞭|了[liao3] or 拜拜[bai2 bai2] → 了 (liǎo), 拜拜 (bái bái). */
function cleanDef(d: string): string {
  return d
    .replace(/\s*[(（]?(?:CL|LT):[^)）/]*[)）]?/g, '')
    .replace(/(?:[^\s|[\]/]+\|)?([^\s|[\]/(（,，;]+)\[([a-zA-Z:1-5 ]+)\]/g, (_m, w: string, p: string) => `${w} (${pinyinToMarks(p)})`)
    .trim();
}

const LINE = /^(\S+) (\S+) \[([^\]]*)\] \/(.*)\/\s*$/;

export function parseCedict(text: string): Dictionary {
  const map = new Map<string, DictEntry[]>();
  const add = (k: string, e: DictEntry) => {
    const list = map.get(k);
    if (!list) map.set(k, [e]);
    else if (!list.includes(e)) list.push(e);
  };
  let size = 0;
  let pos = 0;
  while (pos < text.length) {
    let nl = text.indexOf('\n', pos);
    if (nl < 0) nl = text.length;
    const line = text.slice(pos, nl);
    pos = nl + 1;
    if (!line || line[0] === '#') continue;
    const m = LINE.exec(line);
    if (!m) continue;
    // Pinyin and definitions are converted lazily on first lookup.
    const e = { trad: m[1], simp: m[2], pinyin: m[3], defs: m[4] as unknown as string[], raw: true } as DictEntry & { raw?: boolean };
    add(m[2], e);
    if (m[1] !== m[2]) add(m[1], e);
    size++;
  }
  const ready = (e: DictEntry & { raw?: boolean }) => {
    if (e.raw) {
      e.pinyin = pinyinToMarks(e.pinyin);
      e.defs = (e.defs as unknown as string).split('/').filter(Boolean).map(cleanDef).filter(Boolean);
      delete e.raw;
    }
    return e;
  };
  return {
    size,
    has: (t) => map.has(t),
    hasCommon: (t) => (map.get(t) ?? []).some((e) => /^[a-z]/.test(e.pinyin) && !/^(biến thể|dạng cũ|xem )/.test(String(e.defs))),
    lookup: (t) => (map.get(t) ?? []).map(ready),
  };
}

const VARIANT = /^(biến thể|dạng (cổ|cũ)|cách viết (khác|cũ)|xem |phồn thể của|giản thể của|dùng cho |cũng viết là )/i;
const SURNAME = /^họ [A-ZĐ]/;

/**
 * Order a term's entries for display: the reading that matches the text first, then common
 * words before surnames, proper names and variant-only entries.
 */
export function rankEntries(entries: DictEntry[], readingHint?: string): DictEntry[] {
  const norm = (s: string) => s.normalize('NFC').replace(/[\s']/g, '').toLowerCase();
  const hint = readingHint ? norm(readingHint) : '';
  const score = (e: DictEntry) => {
    let s = 0;
    if (hint && norm(e.pinyin) === hint) s -= 10;
    if (/^[A-ZĀÁǍÀĒÉĚÈŌÓǑÒ]/.test(e.pinyin)) s += 3; // proper noun reading
    if (e.defs.every((d) => VARIANT.test(d))) s += 4;
    if (e.defs.length && SURNAME.test(e.defs[0]) && e.defs.length === 1) s += 2;
    return s;
  };
  return [...entries].sort((a, b) => score(a) - score(b));
}

/** A short Vietnamese gloss for literal translation: the best entry's first meanings. */
export function shortGloss(entries: DictEntry[], readingHint?: string, maxDefs = 2): string {
  const best = rankEntries(entries, readingHint)[0];
  if (!best) return '';
  const defs = best.defs.filter((d) => !VARIANT.test(d));
  return (defs.length ? defs : best.defs).slice(0, maxDefs).join('; ');
}

let loading: Promise<Dictionary | null> | null = null;
let loaded: Dictionary | null = null;

/** The loaded dictionary, or null until loadDictionary() has finished. */
export function getDictionary(): Dictionary | null {
  return loaded;
}

/** Fetch and parse the dictionary once. Resolves to null (and can be retried) if it can't load. */
export function loadDictionary(): Promise<Dictionary | null> {
  if (!loading) {
    loading = fetchGzipText(new URL(CVDICT_URL, document.baseURI).href)
      .then((text) => (loaded = parseCedict(text)))
      .catch(() => {
        loading = null;
        return null;
      });
  }
  return loading;
}

/** Test hook. */
export function setDictionaryForTests(d: Dictionary | null) {
  loaded = d;
  loading = d ? Promise.resolve(d) : null;
}
