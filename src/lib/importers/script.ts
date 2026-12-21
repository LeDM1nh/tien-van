// Traditional-character books (common on Taiwanese and Hong Kong sites) are converted to simplified on
// import, because the grammar rules, HSK levels, name detection and glossaries all work on simplified
// text. Conversion uses opencc-js (MIT/Apache-2.0, already used for Hán Việt), loaded only when needed.
import type { ImportedBook } from './types';

type Conv = (s: string) => string;
let conv: Promise<Conv> | null = null;
function converter(): Promise<Conv> {
  if (!conv) {
    conv = import('opencc-js/t2cn').then((cc) => (cc as unknown as { Converter: (o: { from: string; to: string }) => Conv }).Converter({ from: 'tw', to: 'cn' }));
  }
  return conv;
}

/** Share (0–1) of Han characters in a sample that change when converted to simplified. */
export function traditionalShare(text: string, toSimplified: Conv): number {
  const sample = [...text.slice(0, 6000)].filter((c) => /\p{Script=Han}/u.test(c));
  if (!sample.length) return 0;
  const out = [...toSimplified(sample.join(''))];
  let changed = 0;
  for (let i = 0; i < sample.length; i++) if (out[i] !== sample[i]) changed++;
  return changed / sample.length;
}

/** Ordinary simplified text changes almost nowhere; traditional text changes in roughly 15–30% of characters. */
export const TRADITIONAL_THRESHOLD = 0.05;

export async function simplifyIfTraditional(book: ImportedBook): Promise<{ book: ImportedBook; converted: boolean }> {
  const all = book.chapters.map((c) => c.title + '\n' + c.paragraphs.join('\n')).join('\n');
  if (!/\p{Script=Han}/u.test(all)) return { book, converted: false };
  const toS = await converter();
  if (traditionalShare(all, toS) < TRADITIONAL_THRESHOLD) return { book, converted: false };
  return {
    converted: true,
    book: {
      ...book,
      title: toS(book.title),
      chapters: book.chapters.map((c) => ({ ...c, title: toS(c.title), paragraphs: c.paragraphs.map((p) => toS(p)) })),
    },
  };
}
