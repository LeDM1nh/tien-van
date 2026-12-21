// Vocabulary notebook: merging, search, CSV export and chapter review selection.
import { foldForSearch } from '../../shared/text';
import { chapterLookups, db, type VocabEntry, type VocabExample, type VocabMeaning } from './db';
import { isDue, rate, type Grade4, type SrsCard } from './srs';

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

/** Record a review answer: updates the FSRS schedule and the simple remembered flag. */
export async function rateWord(id: string, grade: Grade4, now = Date.now()): Promise<VocabEntry | undefined> {
  const d = await db();
  const tx = d.transaction('vocab', 'readwrite');
  const e = await tx.store.get(id);
  if (e) {
    const remembered = grade > 1;
    e.review = { remembered, lastReviewed: now, again: (e.review?.again ?? 0) + (remembered ? 0 : 1) };
    e.srs = rate(e.srs, grade, now);
    await tx.store.put(e);
  }
  await tx.done;
  return e;
}

export async function setReview(id: string, remembered: boolean): Promise<void> {
  await rateWord(id, remembered ? 3 : 1);
}

/** Today's review: words whose review is due (oldest first), then up to `newLimit` never-reviewed words. */
export function dailyQueue(vocab: VocabEntry[], now = Date.now(), newLimit = 10): VocabEntry[] {
  const due = vocab.filter((v) => isDue(v.srs, now)).sort((a, b) => a.srs!.due - b.srs!.due);
  const fresh = vocab.filter((v) => !v.srs).sort((a, b) => a.createdAt - b.createdAt).slice(0, newLimit);
  return [...due, ...fresh];
}

export function dueCount(vocab: VocabEntry[], now = Date.now()): number {
  return vocab.filter((v) => isDue(v.srs, now)).length;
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

function tsvCell(v: string): string {
  return v.replace(/[\t\r\n]+/g, ' ').trim();
}

/**
 * Tab-separated notes for Anki (File → Import). The header lines tell Anki 2.1.54+ the separator,
 * that fields are HTML, and the column names; older versions skip them as comments. The example
 * sentence is given twice: with the word in bold, and with the word blanked as a cloze-style hint.
 */
export function toAnkiTsv(entries: VocabEntry[]): string {
  const esc = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const lines = ['#separator:tab', '#html:true', '#tags column:6', '#columns:Hanzi\tPinyin\tMeaning\tSentence\tSentenceBlank\tTags'];
  for (const e of entries) {
    const ex = e.examples[0]?.sentence ?? '';
    const first = e.term.split('…')[0] || e.term;
    const bold = ex ? esc(ex).replace(esc(first), `<b>${esc(first)}</b>`) : '';
    const blank = ex ? esc(ex).replace(esc(first), '＿'.repeat([...first].length)) : '';
    const book = e.examples[0]?.bookTitle ?? '';
    const tags = ['tien-van', book ? `tien-van::${book.replace(/\s+/g, '_')}` : ''].filter(Boolean).join(' ');
    lines.push([esc(e.term), esc(e.pinyin), esc(e.meanings.map((m) => m.vi).join('; ')), bold, blank, tags].map(tsvCell).join('\t'));
  }
  return lines.join('\n') + '\n';
}

export interface ReviewItem {
  term: string;
  pinyin: string;
  meaning: string;
  sentence: string;
  vocabId: string | null; // null when the word was only looked up, not saved
  reason: 'saved' | 'looked-up' | 'due' | 'new';
  srs?: SrsCard | null;
}

/** Review items for the notebook's daily review. */
export function toReviewItems(entries: VocabEntry[], now = Date.now()): ReviewItem[] {
  return entries.map((v) => ({
    term: v.term,
    pinyin: v.pinyin,
    meaning: v.meanings.map((m) => m.vi).join('; '),
    sentence: v.examples[v.examples.length - 1]?.sentence ?? '',
    vocabId: v.id,
    reason: isDue(v.srs, now) ? 'due' : 'new',
    srs: v.srs ?? null,
  }));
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
    items.push({ term: v.term, pinyin: v.pinyin, meaning: v.meanings.map((m) => m.vi).join('; '), sentence: ex!.sentence, vocabId: v.id, reason: 'saved', srs: v.srs ?? null });
  }
  const looked = (await chapterLookups(bookId, chapter)).filter((l) => l.count >= 2 && !seen.has(l.term)).sort((a, b) => b.count - a.count);
  for (const l of looked) {
    if (items.length >= limit) break;
    items.push({ term: l.term, pinyin: l.pinyin, meaning: glossFor(l.term), sentence: l.sentence, vocabId: null, reason: 'looked-up' });
  }
  return items;
}
