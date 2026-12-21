// HSK 3.0 levels for words, so learners can see how advanced a word or a chapter is (as Du Chinese,
// Readibu and Pleco do). Data: Complete HSK Vocabulary (MIT), reduced to "word<TAB>level" by
// scripts/build-hsk.ts and loaded in the browser on first use. Level 7 stands for the 7–9 band.
import { fetchGzipText } from './gz';

export type HskLevel = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface HskTable {
  get(word: string): HskLevel | undefined;
  size: number;
}

export const HSK_URL = 'data/hsk/hsk30.txt.gz';

export function parseHsk(text: string): HskTable {
  const map = new Map<string, HskLevel>();
  for (const line of text.split('\n')) {
    const tab = line.indexOf('\t');
    if (tab <= 0) continue;
    const lv = Number(line.slice(tab + 1));
    if (lv >= 1 && lv <= 7) map.set(line.slice(0, tab), lv as HskLevel);
  }
  return { get: (w) => map.get(w), size: map.size };
}

export function hskLabel(level: HskLevel): string {
  return level === 7 ? 'HSK 7–9' : `HSK ${level}`;
}

/** Every word of HSK levels 1..max (for "I already know HSK 1–N"). */
export function hskWordsUpTo(text: string, max: number): string[] {
  const out: string[] = [];
  for (const line of text.split('\n')) {
    const tab = line.indexOf('\t');
    if (tab > 0 && Number(line.slice(tab + 1)) <= max) out.push(line.slice(0, tab));
  }
  return out;
}

let loading: Promise<HskTable | null> | null = null;
let loaded: HskTable | null = null;
let rawText = '';

export function getHsk(): HskTable | null {
  return loaded;
}

export function loadHsk(): Promise<HskTable | null> {
  if (!loading) {
    loading = fetchGzipText(new URL(HSK_URL, document.baseURI).href)
      .then((t) => {
        rawText = t;
        return (loaded = parseHsk(t));
      })
      .catch(() => {
        loading = null;
        return null;
      });
  }
  return loading;
}

/** The raw list, loading it if needed (empty string when it can't be fetched). */
export async function hskText(): Promise<string> {
  await loadHsk();
  return rawText;
}
