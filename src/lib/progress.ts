// Word status (new / learning / known), as LingQ and Readibu track it, and per-chapter statistics:
// how much of a chapter the learner already knows and which HSK levels its new words come from.
import type { HskLevel, HskTable } from './hsk';
import type { Token } from './segment';
import { isMature, type SrsCard } from './srs';

export type WordStatus = 'known' | 'learning' | 'new';

export interface StatusSources {
  known: Set<string>;
  vocab: Map<string, { srs?: SrsCard | null }>;
}

export function wordStatus(term: string, src: StatusSources): WordStatus {
  if (src.known.has(term)) return 'known';
  const v = src.vocab.get(term);
  if (v) return isMature(v.srs) ? 'known' : 'learning';
  return 'new';
}

export interface ChapterStats {
  /** Running words (tokens), names excluded. */
  words: number;
  knownWords: number;
  learningWords: number;
  /** Share of running words already known, 0–100. */
  knownPct: number;
  /** Distinct words not yet known or being learned. */
  newUnique: number;
  /** Distinct new words by HSK level; key 0 = outside the HSK list. */
  newByLevel: Record<number, number>;
  /** Most frequent new words in the chapter, for a quick pre-reading list. */
  topNew: { term: string; count: number; level: HskLevel | 0; p: number; token: Token }[];
}

export function chapterStats(paragraphs: Token[][], src: StatusSources, opts: { skip?: (term: string) => boolean; hsk?: HskTable | null } = {}): ChapterStats {
  let words = 0;
  let knownWords = 0;
  let learningWords = 0;
  const newCounts = new Map<string, number>();
  const firstSeen = new Map<string, { p: number; token: Token }>();
  paragraphs.forEach((toks, p) => {
    for (const t of toks) {
      if (!t.word || opts.skip?.(t.text)) continue;
      words++;
      const st = wordStatus(t.text, src);
      if (st === 'known') knownWords++;
      else if (st === 'learning') learningWords++;
      else {
        newCounts.set(t.text, (newCounts.get(t.text) ?? 0) + 1);
        if (!firstSeen.has(t.text)) firstSeen.set(t.text, { p, token: t });
      }
    }
  });
  const newByLevel: Record<number, number> = {};
  for (const term of newCounts.keys()) {
    const lv = opts.hsk?.get(term) ?? 0;
    newByLevel[lv] = (newByLevel[lv] ?? 0) + 1;
  }
  const topNew = [...newCounts]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh'))
    .slice(0, 12)
    .map(([term, count]) => ({ term, count, level: opts.hsk?.get(term) ?? (0 as const), ...firstSeen.get(term)! }));
  return {
    words,
    knownWords,
    learningWords,
    knownPct: words ? Math.round((knownWords / words) * 100) : 0,
    newUnique: newCounts.size,
    newByLevel,
    topNew,
  };
}

/** Tone number (1–5, 5 = neutral) of a tone-marked pinyin syllable. */
export function toneOf(syllable: string): 1 | 2 | 3 | 4 | 5 {
  const s = syllable.normalize('NFD');
  if (s.includes('\u0304')) return 1;
  if (s.includes('\u0301')) return 2;
  if (s.includes('\u030C')) return 3;
  if (s.includes('\u0300')) return 4;
  return 5;
}
