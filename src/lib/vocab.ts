// Vocabulary notebook: merging, search, CSV export and chapter review selection.
import { foldForSearch } from '../../shared/text';
import { chapterLookups, db, type VocabEntry, type VocabExample, type VocabMeaning } from './db';

export function vocabId(term: string, pinyin: string): string {
  return `${term}|${foldForSearch(pinyin)}`;
}

export interface SaveWordInput {
  term: string;
  pinyin: string;
  meaning: VocabMeaning;
  example: VocabExample | null;
}

/** Merge into an existing entry with the same term and reading, keeping distinct meanings and examples. */
export function mergeEntry(prev: VocabEntry | undefined, input: SaveWordInput, now = Date.now()): VocabEntry {
  const entry: VocabEntry = prev
    ? { ...prev, meanings: [...prev.meanings], examples: [...prev.examples] }
    : {
        id: vocabId(input.term, input.pinyin),
        term: input.term,
        pinyin: input.pinyin,
        meanings: [],
        examples: [],
        createdAt: now,
        updatedAt: now,
        review: null,
      };
  const vi = input.meaning.vi.trim();
  if (vi && !entry.meanings.some((m) => foldForSearch(m.vi) === foldForSearch(vi))) entry.meanings.push({ ...input.meaning, vi });
  if (input.example && !entry.examples.some((e) => e.sentence === input.example!.sentence && e.bookId === input.example!.bookId)) {
    entry.examples.push(input.example);
  }
  entry.updatedAt = now;
  return entry;
}

export async function saveWord(input: SaveWordInput): Promise<VocabEntry> {
  const d = await db();
  const tx = d.transaction('vocab', 'readwrite');
  const id = vocabId(input.term, input.pinyin);
  const merged = mergeEntry(await tx.store.get(id), input);
  await tx.store.put(merged);
  await tx.done;
  return merged;
}

export async function listVocab(): Promise<VocabEntry[]> {
  const all = await (await db()).getAll('vocab');
  return all.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function deleteVocab(id: string): Promise<void> {
  await (await db()).delete('vocab', id);
}

export async function setReview(id: string, remembered: boolean): Promise<void> {
  const d = await db();
  const tx = d.transaction('vocab', 'readwrite');
  const e = await tx.store.get(id);
  if (e) {
    e.review = { remembered, lastReviewed: Date.now(), again: (e.review?.again ?? 0) + (remembered ? 0 : 1) };
    await tx.store.put(e);
  }
  await tx.done;
}

/** Match Chinese, pinyin with or without tones (or tone numbers), Vietnamese with or without accents. */
export function matchesQuery(e: VocabEntry, query: string): boolean {
  const q = query.trim();
  if (!q) return true;
  if (/\p{Script=Han}/u.test(q)) return e.term.includes(q) || e.examples.some((x) => x.sentence.includes(q));
  const fq = foldForSearch(q);
  if (!fq) return true;
  if (foldForSearch(e.pinyin).includes(fq)) return true;
  // Accent-sensitive match first is implied by folding both sides; also check raw lowercase for exact accents.
  return e.meanings.some((m) => foldForSearch(m.vi).includes(fq) || m.vi.toLowerCase().includes(q.toLowerCase()));
}

function csvCell(v: string): string {
  return /[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

/** UTF-8 CSV with BOM so spreadsheet apps detect Chinese and Vietnamese correctly. */
export function toCsv(entries: VocabEntry[]): string {
  const header = ['Từ', 'Pinyin', 'Nghĩa tiếng Việt', 'Câu ví dụ', 'Truyện', 'Chương', 'Ngày lưu'];
  const rows = entries.map((e) => {
    const ex = e.examples[0];
    return [
      e.term,
      e.pinyin,
      e.meanings.map((m) => m.vi).join(' ; '),
      e.examples.map((x) => x.sentence).join(' | '),
      ex?.bookTitle ?? '',
      ex?.chapterTitle ?? '',
      new Date(e.createdAt).toISOString().slice(0, 10),
    ];
  });
  return '\uFEFF' + [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

export interface ReviewItem {
  term: string;
  pinyin: string;
  meaning: string;
  sentence: string;
  vocabId: string | null; // null when the word was only looked up, not saved
  reason: 'saved' | 'looked-up';
}

/** Up to five words for this chapter: saved words first, then words looked up at least twice. */
export async function chapterReview(
  bookId: string,
  chapter: number,
  glossFor: (term: string) => string,
  limit = 5,
): Promise<ReviewItem[]> {
  const vocab = await listVocab();
  const items: ReviewItem[] = [];
  const seen = new Set<string>();
  const saved = vocab
    .map((v) => ({ v, ex: v.examples.find((x) => x.bookId === bookId && x.chapterIndex === chapter) }))
    .filter((x) => x.ex)
    .sort((a, b) => Number(a.v.review?.remembered ?? false) - Number(b.v.review?.remembered ?? false));
  for (const { v, ex } of saved) {
    if (items.length >= limit) break;
    seen.add(v.term);
    items.push({ term: v.term, pinyin: v.pinyin, meaning: v.meanings.map((m) => m.vi).join('; '), sentence: ex!.sentence, vocabId: v.id, reason: 'saved' });
  }
  const looked = (await chapterLookups(bookId, chapter)).filter((l) => l.count >= 2 && !seen.has(l.term)).sort((a, b) => b.count - a.count);
  for (const l of looked) {
    if (items.length >= limit) break;
    items.push({ term: l.term, pinyin: l.pinyin, meaning: glossFor(l.term), sentence: l.sentence, vocabId: null, reason: 'looked-up' });
  }
  return items;
}
