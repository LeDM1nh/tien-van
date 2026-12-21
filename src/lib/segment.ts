// Local segmentation and pinyin for one paragraph.
// Every token is an exact slice of the paragraph: tokens.map(t => t.text).join('') === paragraph.
import { pinyin as pinyinPro } from 'pinyin-pro';
import { isHanChar } from '../../shared/text';

export interface Token {
  start: number; // UTF-16 offset in the paragraph
  end: number;
  text: string;
  /** One tone-marked syllable per Han character, in order (local, context-aware reading). */
  syllables: string[];
  /** Display pinyin; may come from a contextual refinement. Empty for punctuation. */
  pinyin: string;
  /** True when the token contains at least one Han character and can be looked up. */
  word: boolean;
}

/** A span forced to be a single unit (from a glossary, the sample or Claude), optional pinyin override. */
export interface ForcedSpan {
  start: number;
  end: number;
  pinyin?: string;
}

const PRONOUNS = ['我们', '你们', '他们', '她们', '咱们', '我', '你', '他', '她', '它', '您'];
const FUNCTION_CHARS = new Set('在把被就也都又还要会能对给从向和是说想却便已才将让叫'.split(''));

let segmenter: Intl.Segmenter | null = null;
function getSegmenter(): Intl.Segmenter | null {
  if (segmenter) return segmenter;
  if (typeof Intl === 'undefined' || !('Segmenter' in Intl)) return null;
  segmenter = new Intl.Segmenter('zh', { granularity: 'word' });
  return segmenter;
}

/** Split text into raw segments with the platform's dictionary segmenter (ICU). */
function icuSegments(text: string, base: number): { start: number; end: number }[] {
  const seg = getSegmenter();
  const out: { start: number; end: number }[] = [];
  if (!seg) {
    // Fallback: one code point per token.
    let i = 0;
    for (const ch of text) {
      out.push({ start: base + i, end: base + i + ch.length });
      i += ch.length;
    }
    return out;
  }
  for (const s of seg.segment(text)) {
    const start = base + s.index;
    const end = start + s.segment.length;
    // Split pronoun + function word merges such as 他在 → 他 / 在.
    const pr = PRONOUNS.find((p) => s.segment.startsWith(p) && s.segment.length === p.length + 1);
    if (pr && FUNCTION_CHARS.has(s.segment.slice(pr.length))) {
      out.push({ start, end: start + pr.length }, { start: start + pr.length, end });
      continue;
    }
    out.push({ start, end });
  }
  return out;
}

/** Find non-overlapping occurrences of override terms, longest first, scanning left to right. */
export function findTermSpans(text: string, terms: Iterable<string>): ForcedSpan[] {
  const byFirst = new Map<string, string[]>();
  for (const t of terms) {
    if (t.length < 2) continue;
    const k = t[0];
    const list = byFirst.get(k) ?? [];
    list.push(t);
    byFirst.set(k, list);
  }
  for (const list of byFirst.values()) list.sort((a, b) => b.length - a.length);
  const spans: ForcedSpan[] = [];
  let i = 0;
  while (i < text.length) {
    const cands = byFirst.get(text[i]);
    const hit = cands?.find((t) => text.startsWith(t, i));
    if (hit) {
      spans.push({ start: i, end: i + hit.length });
      i += hit.length;
    } else i++;
  }
  return spans;
}

function mergeForced(primary: ForcedSpan[], secondary: ForcedSpan[], length: number): ForcedSpan[] {
  const taken: ForcedSpan[] = [];
  const overlaps = (a: ForcedSpan) => taken.some((b) => a.start < b.end && b.start < a.end);
  for (const s of [...primary, ...secondary]) {
    if (s.start < 0 || s.end > length || s.start >= s.end) continue;
    if (!overlaps(s)) taken.push(s);
  }
  return taken.sort((a, b) => a.start - b.start);
}

const APOSTROPHE_BEFORE = /^[aeoāáǎàēéěèōóǒò]/;
/** Join syllables as a word: "xiū" + "liàn" → "xiūliàn", "xī" + "ān" → "xī'ān". */
export function joinSyllables(syl: string[]): string {
  return syl.reduce((acc, s, i) => acc + (i > 0 && APOSTROPHE_BEFORE.test(s) ? "'" : '') + s, '');
}

/** Contextual per-character readings for the paragraph (index = UTF-16 offset of the char). */
function readingsByOffset(text: string): Map<number, string> {
  const map = new Map<number, string>();
  const items = pinyinPro(text, { type: 'all' }) as { origin: string; pinyin: string; isZh: boolean }[];
  let i = 0;
  let aligned = true;
  for (const ch of text) {
    const it = items.shift();
    if (!it || it.origin !== ch) {
      aligned = false;
      break;
    }
    if (it.isZh && it.pinyin) map.set(i, it.pinyin);
    i += ch.length;
  }
  if (!aligned) {
    // Defensive fallback: per-character readings without context.
    map.clear();
    let j = 0;
    for (const ch of text) {
      if (isHanChar(ch)) map.set(j, pinyinPro(ch));
      j += ch.length;
    }
  }
  return map;
}

export interface SegmentOptions {
  /** Terms that must stay together (glossary, built-in cultivation terms). */
  terms?: Iterable<string>;
  /** Refined spans (from the sample or Claude), applied before terms. */
  forced?: ForcedSpan[];
  /** Offline dictionary used to keep known phrases together and split unknown merges. */
  dict?: WordSet;
}

export interface WordSet {
  has(word: string): boolean;
  /** Known as an ordinary word (not only as a name or variant spelling). */
  hasCommon?(word: string): boolean;
}

const MAX_PHRASE = 8;
const SPLIT_CHARS = new Set('了的在是就也都把被着过和与给对从向又还不没'.split(''));
const HAN_ONLY = /^\p{Script=Han}+$/u;

type Range = { start: number; end: number; pinyin?: string; locked?: boolean };

/**
 * Dictionary pass over the segmenter's output (never touching forced spans):
 * 1. a multi-character segment the dictionary doesn't know is split by longest match;
 * 2. runs of segments that together form a known word or phrase of 3+ characters
 *    (idioms, names, set phrases such as 修炼成仙) are merged into one unit, and two single
 *    characters that form an ordinary two-character word (只 + 见 → 只见) are joined.
 */
export function applyDictionary(text: string, ranges: Range[], dict: WordSet): Range[] {
  const split: Range[] = [];
  for (const r of ranges) {
    const s = text.slice(r.start, r.end);
    if (r.locked || s.length < 2 || !HAN_ONLY.test(s) || dict.has(s)) {
      split.push(r);
      continue;
    }
    // Work in code points so characters outside the BMP (𠀾) are never cut in half.
    const cps = [...s];
    const offs: number[] = [0];
    for (const c of cps) offs.push(offs[offs.length - 1] + c.length);
    const pieces: Range[] = [];
    let i = 0;
    while (i < cps.length) {
      let len = Math.min(MAX_PHRASE, cps.length - i);
      while (len > 1 && !dict.has(cps.slice(i, i + len).join(''))) len--;
      pieces.push({ start: r.start + offs[i], end: r.start + offs[i + len] });
      i += len;
    }
    // Only split when it finds a real word or a grammar character inside; otherwise keep the
    // segment whole, which protects unknown names (林风) from being cut into single characters.
    const useful = pieces.some((p) => [...text.slice(p.start, p.end)].length > 1 && p.end - p.start < s.length) || pieces.some((p) => SPLIT_CHARS.has(text.slice(p.start, p.end)));
    split.push(...(useful ? pieces : [r]));
  }
  const out: Range[] = [];
  for (let i = 0; i < split.length; ) {
    const r = split[i];
    let best = i;
    if (!r.locked && HAN_ONLY.test(text.slice(r.start, r.end))) {
      for (let j = i + 1; j < split.length && split[j].end - r.start <= MAX_PHRASE; j++) {
        const q = split[j];
        if (q.locked || q.start !== split[j - 1].end || !HAN_ONLY.test(text.slice(q.start, q.end))) break;
        const w = text.slice(r.start, q.end);
        if (w.length >= 3 ? dict.has(w) : j === i + 1 && r.end - r.start === 1 && q.end - q.start === 1 && (dict.hasCommon ?? dict.has)(w)) best = j;
      }
    }
    out.push(best === i ? r : { start: r.start, end: split[best].end });
    i = best + 1;
  }
  return out;
}

export function segmentParagraph(text: string, opts: SegmentOptions = {}): Token[] {
  const forced = mergeForced(opts.forced ?? [], opts.terms ? findTermSpans(text, opts.terms) : [], text.length);
  let ranges: Range[] = [];
  let pos = 0;
  for (const f of forced) {
    if (f.start > pos) ranges.push(...icuSegments(text.slice(pos, f.start), pos));
    ranges.push({ ...f, locked: true });
    pos = f.end;
  }
  if (pos < text.length) ranges.push(...icuSegments(text.slice(pos), pos));
  if (opts.dict) ranges = applyDictionary(text, ranges, opts.dict);

  const readings = readingsByOffset(text);
  return ranges.map((r) => {
    const slice = text.slice(r.start, r.end);
    const syllables: string[] = [];
    let off = r.start;
    let word = false;
    for (const ch of slice) {
      if (isHanChar(ch)) {
        word = true;
        syllables.push(readings.get(off) ?? '');
      }
      off += ch.length;
    }
    const local = joinSyllables(syllables.filter(Boolean));
    return { start: r.start, end: r.end, text: slice, syllables, pinyin: r.pinyin || local, word };
  });
}

/** Index of the token covering a UTF-16 offset. */
export function tokenAt(tokens: Token[], offset: number): number {
  let lo = 0;
  let hi = tokens.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (tokens[mid].end <= offset) lo = mid + 1;
    else if (tokens[mid].start > offset) hi = mid - 1;
    else return mid;
  }
  return -1;
}
