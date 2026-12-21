// Word-by-word ("dịch sát") Vietnamese glosses built only from local data: the user's glossary and
// notebook, the built-in word list and CVDICT. Nothing here calls a server.
import { rankEntries, shortGloss, type Dictionary, type DictEntry } from './cvdict';
import type { OfflineGloss } from './gloss';
import type { Token } from './segment';

export type WordGlossSource = OfflineGloss['source'] | 'cvdict';

export interface WordGloss {
  /** Short meaning for the literal line, e.g. "tu luyện". */
  short: string;
  /** Fuller meaning for lists and cards. */
  full: string;
  source: WordGlossSource;
}

/** "(đạo sĩ) tu luyện khổ hạnh; thực hành…" → "tu luyện khổ hạnh". Keeps a lone "(trợ từ …)". */
export function shortVi(def: string, max = 24): string {
  let s = def.split(/\s*[;；]\s*/)[0].trim();
  const stripped = s.replace(/\s*[(（][^()（）]*[)）]\s*/g, ' ').replace(/\s+/g, ' ').trim();
  if (stripped) s = stripped;
  else s = s.replace(/^[(（](.*)[)）]$/, '[$1]');
  s = s.split(/\s*,\s*(?![^()]*\))/)[0].trim();
  return s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s;
}

export function dictEntriesFor(dict: Dictionary | null, term: string, pinyin?: string): DictEntry[] {
  return dict ? rankEntries(dict.lookup(term), pinyin) : [];
}

export function wordGloss(
  term: string,
  pinyin: string,
  offline: (t: string) => OfflineGloss | null,
  dict: Dictionary | null,
): WordGloss | null {
  const g = offline(term);
  if (g) return { short: shortVi(g.vi), full: g.vi, source: g.source };
  if (!dict) return null;
  const entries = dict.lookup(term);
  if (!entries.length) return null;
  const full = shortGloss(entries, pinyin, 3);
  return full ? { short: shortVi(full), full, source: 'cvdict' } : null;
}

export interface LiteralPart {
  token: Token;
  gloss: WordGloss | null;
}

/** Literal gloss for each word of a sentence, in Chinese word order. */
export function literalParts(
  tokens: Token[],
  offline: (t: string) => OfflineGloss | null,
  dict: Dictionary | null,
): LiteralPart[] {
  return tokens.filter((t) => t.word).map((token) => ({ token, gloss: wordGloss(token.text, token.pinyin, offline, dict) ?? splitGloss(token, offline, dict) }));
}

/** For a word no source knows, glue together the meanings of its characters. */
function splitGloss(token: Token, offline: (t: string) => OfflineGloss | null, dict: Dictionary | null): WordGloss | null {
  const chars = [...token.text];
  if (chars.length < 2) return null;
  const parts = chars.map((c, i) => wordGloss(c, token.syllables[i] ?? '', offline, dict)?.short ?? '?');
  if (parts.every((p) => p === '?')) return null;
  return { short: parts.join(' + '), full: parts.join(' + '), source: 'cvdict' };
}

/**
 * Longer dictionary phrases around a word: windows of neighbouring words (up to 8 characters)
 * that CVDICT knows, such as 修炼成仙 around 修炼. Returns sentence-level offsets.
 */
export function phrasesAround(tokens: Token[], index: number, dict: Dictionary | null, maxChars = 8): { start: number; end: number; text: string }[] {
  if (!dict) return [];
  const out: { start: number; end: number; text: string }[] = [];
  const hanRun = (i: number) => tokens[i]?.word && /^\p{Script=Han}+$/u.test(tokens[i].text);
  if (!hanRun(index)) return out;
  let lo = index;
  while (lo > 0 && hanRun(lo - 1) && tokens[index].end - tokens[lo - 1].start <= maxChars) lo--;
  for (let a = lo; a <= index; a++) {
    for (let b = index; b < tokens.length && hanRun(b) && tokens[b].end - tokens[a].start <= maxChars; b++) {
      if (a === index && b === index) continue;
      const text = tokens.slice(a, b + 1).map((t) => t.text).join('');
      if (text.length >= 2 && dict.has(text)) out.push({ start: tokens[a].start, end: tokens[b].end, text });
    }
  }
  return out.sort((x, y) => y.text.length - x.text.length).slice(0, 4);
}
