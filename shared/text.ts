// Text helpers that must behave identically in the browser and on the server.
// All offsets are UTF-16 code-unit indexes (what String.prototype.slice uses),
// and helpers never split a surrogate pair.

const HAN_RE = /\p{Script=Han}/u;
const PUNCT_RE = /^[\p{P}\p{S}\s]+$/u;

export function isHanChar(ch: string): boolean {
  return HAN_RE.test(ch);
}

export function countHan(text: string): number {
  let n = 0;
  for (const ch of text) if (HAN_RE.test(ch)) n++;
  return n;
}

export function isPunctuationOrSpace(text: string): boolean {
  return PUNCT_RE.test(text);
}

/** Code points with their UTF-16 offsets. */
export function codePoints(text: string): { ch: string; start: number; end: number }[] {
  const out: { ch: string; start: number; end: number }[] = [];
  let i = 0;
  for (const ch of text) {
    out.push({ ch, start: i, end: i + ch.length });
    i += ch.length;
  }
  return out;
}

const SENTENCE_END = new Set(['。', '！', '？', '!', '?', '；', ';', '…']);
const CLOSERS = new Set(['”', '’', '」', '』', '"', "'", '）', ')', '》', '】']);

export interface SentenceSpan {
  start: number;
  end: number;
  text: string;
}

/**
 * Split a paragraph into sentences without dropping or changing characters.
 * Concatenating every `text` returns the paragraph exactly.
 */
export function splitSentences(paragraph: string): SentenceSpan[] {
  const out: SentenceSpan[] = [];
  let start = 0;
  let i = 0;
  const n = paragraph.length;
  while (i < n) {
    const ch = paragraph[i];
    if (SENTENCE_END.has(ch)) {
      let j = i + 1;
      while (j < n && (SENTENCE_END.has(paragraph[j]) || CLOSERS.has(paragraph[j]))) j++;
      out.push({ start, end: j, text: paragraph.slice(start, j) });
      start = j;
      i = j;
    } else {
      i++;
    }
  }
  if (start < n) out.push({ start, end: n, text: paragraph.slice(start, n) });
  // Fold whitespace-only tails into the previous sentence.
  return out.reduce<SentenceSpan[]>((acc, s) => {
    if (acc.length && s.text.trim() === '') {
      const prev = acc[acc.length - 1];
      acc[acc.length - 1] = { start: prev.start, end: s.end, text: prev.text + s.text };
    } else acc.push(s);
    return acc;
  }, []);
}

export function sentenceAt(paragraph: string, offset: number): SentenceSpan {
  const all = splitSentences(paragraph);
  return all.find((s) => offset >= s.start && offset < s.end) ?? all[all.length - 1] ?? { start: 0, end: 0, text: '' };
}

/**
 * Find each piece of a (possibly discontinuous) phrase in the sentence, in order.
 * Returns null if any piece is missing. `from` biases the search toward reading order.
 */
export function locateParts(sentence: string, parts: string[], from = 0): [number, number][] | null {
  const attempt = (origin: number): [number, number][] | null => {
    const ranges: [number, number][] = [];
    let cursor = origin;
    for (const part of parts) {
      if (!part) return null;
      const idx = sentence.indexOf(part, cursor);
      if (idx < 0) return null;
      ranges.push([idx, idx + part.length]);
      cursor = idx + part.length;
    }
    return ranges;
  };
  return attempt(from) ?? (from > 0 ? attempt(0) : null);
}

/** Lowercase, remove Vietnamese and pinyin diacritics, tone numbers, spaces and apostrophes. */
export function foldForSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[0-9'’\s·-]/g, '');
}
