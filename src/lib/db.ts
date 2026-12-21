// Local storage in IndexedDB. Books, vocabulary and glossary never leave the device.
import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { ForcedSpan } from './segment';
import type { SrsCard } from './srs';

export interface BookMeta {
  id: string;
  title: string;
  source: string;
  createdAt: number;
  chapterTitles: string[];
  chapterSizes: number[]; // paragraphs per chapter
  progress: { chapter: number; paragraph: number; updatedAt: number } | null;
  sample?: boolean;
  /** Estimated HSK difficulty (see difficulty.ts); absent for books added before it existed. */
  level?: number;
}

export interface ChapterRecord {
  bookId: string;
  index: number;
  title: string;
  paragraphs: string[];
}

export interface VocabMeaning {
  vi: string;
  source: 'claude' | 'offline' | 'sample' | 'glossary' | 'user';
  addedAt: number;
}

export interface VocabExample {
  sentence: string;
  bookId: string;
  bookTitle: string;
  chapterIndex: number;
  chapterTitle: string;
  paragraph: number;
  addedAt: number;
}

export interface VocabEntry {
  id: string; // term + reading
  term: string;
  pinyin: string;
  meanings: VocabMeaning[];
  examples: VocabExample[];
  createdAt: number;
  updatedAt: number;
  review: { remembered: boolean; lastReviewed: number; again: number } | null;
  /** Spaced-repetition schedule (FSRS); absent until the word is first reviewed. */
  srs?: SrsCard | null;
}

export interface GlossaryEntry {
  bookId: string;
  term: string;
  vi: string; // preferred Vietnamese rendering
  kind: 'name' | 'sect' | 'place' | 'rank' | 'other';
  note: string;
  updatedAt: number;
}

export interface LookupStat {
  bookId: string;
  chapter: number;
  term: string;
  pinyin: string;
  count: number;
  sentence: string;
  paragraph: number;
  lastAt: number;
}

interface TienVanDB extends DBSchema {
  books: { key: string; value: BookMeta };
  chapters: { key: [string, number]; value: ChapterRecord; indexes: { byBook: string } };
  vocab: { key: string; value: VocabEntry };
  glossary: { key: [string, string]; value: GlossaryEntry; indexes: { byBook: string } };
  lookups: { key: [string, number, string]; value: LookupStat; indexes: { byBookChapter: [string, number] } };
  aiCache: { key: string; value: { key: string; value: unknown; at: number } };
  refinements: { key: string; value: { key: string; spans: ForcedSpan[] } };
  meta: { key: string; value: { key: string; value: unknown } };
}

let dbp: Promise<IDBPDatabase<TienVanDB>> | null = null;
export function db(): Promise<IDBPDatabase<TienVanDB>> {
  if (!dbp) {
    dbp = openDB<TienVanDB>('tien-van', 1, {
      upgrade(d) {
        d.createObjectStore('books', { keyPath: 'id' });
        const ch = d.createObjectStore('chapters', { keyPath: ['bookId', 'index'] });
        ch.createIndex('byBook', 'bookId');
        d.createObjectStore('vocab', { keyPath: 'id' });
        const gl = d.createObjectStore('glossary', { keyPath: ['bookId', 'term'] });
        gl.createIndex('byBook', 'bookId');
        const lk = d.createObjectStore('lookups', { keyPath: ['bookId', 'chapter', 'term'] });
        lk.createIndex('byBookChapter', ['bookId', 'chapter']);
        d.createObjectStore('aiCache', { keyPath: 'key' });
        d.createObjectStore('refinements', { keyPath: 'key' });
        d.createObjectStore('meta', { keyPath: 'key' });
      },
    });
  }
  return dbp;
}

/** Test hook: forget the open connection (used with fake-indexeddb). */
export async function resetDbConnection(): Promise<void> {
  const open = dbp;
  dbp = null;
  if (open) (await open).close();
}

export function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

// ---------- books ----------
export async function saveBook(meta: BookMeta, chapters: { title: string; paragraphs: string[] }[]): Promise<void> {
  const d = await db();
  const tx = d.transaction(['books', 'chapters'], 'readwrite');
  await tx.objectStore('books').put(meta);
  for (let i = 0; i < chapters.length; i++) {
    await tx.objectStore('chapters').put({ bookId: meta.id, index: i, title: chapters[i].title, paragraphs: chapters[i].paragraphs });
  }
  await tx.done;
}

export async function listBooks(): Promise<BookMeta[]> {
  const all = await (await db()).getAll('books');
  return all.sort((a, b) => (b.progress?.updatedAt ?? b.createdAt) - (a.progress?.updatedAt ?? a.createdAt));
}

export async function getBook(id: string): Promise<BookMeta | undefined> {
  return (await db()).get('books', id);
}

export async function getChapter(bookId: string, index: number): Promise<ChapterRecord | undefined> {
  return (await db()).get('chapters', [bookId, index]);
}

export async function deleteBook(id: string): Promise<void> {
  const d = await db();
  const tx = d.transaction(['books', 'chapters', 'glossary', 'lookups', 'refinements'], 'readwrite');
  await tx.objectStore('books').delete(id);
  for (const key of await tx.objectStore('chapters').index('byBook').getAllKeys(id)) await tx.objectStore('chapters').delete(key);
  for (const key of await tx.objectStore('glossary').index('byBook').getAllKeys(id)) await tx.objectStore('glossary').delete(key);
  const lk = tx.objectStore('lookups');
  for (const key of await lk.getAllKeys()) if (key[0] === id) await lk.delete(key);
  const rf = tx.objectStore('refinements');
  for (const key of await rf.getAllKeys()) if (key.startsWith(`${id}:`)) await rf.delete(key);
  await tx.done;
}

export async function saveProgress(bookId: string, chapter: number, paragraph: number): Promise<void> {
  const d = await db();
  const tx = d.transaction('books', 'readwrite');
  const book = await tx.store.get(bookId);
  if (book) {
    book.progress = { chapter, paragraph, updatedAt: Date.now() };
    await tx.store.put(book);
  }
  await tx.done;
}

// ---------- meta ----------
export async function getMeta<T>(key: string): Promise<T | undefined> {
  return (await (await db()).get('meta', key))?.value as T | undefined;
}
export async function setMeta(key: string, value: unknown): Promise<void> {
  await (await db()).put('meta', { key, value });
}

// ---------- known words ----------
const KNOWN_KEY = 'knownWords';
export async function getKnownWords(): Promise<string[]> {
  return (await getMeta<string[]>(KNOWN_KEY)) ?? [];
}
export async function setKnownWords(words: Iterable<string>): Promise<void> {
  await setMeta(KNOWN_KEY, [...new Set(words)]);
}

// ---------- AI cache & refinements ----------
export async function cacheGet<T>(key: string): Promise<T | undefined> {
  return (await (await db()).get('aiCache', key))?.value as T | undefined;
}
export async function cachePut(key: string, value: unknown): Promise<void> {
  await (await db()).put('aiCache', { key, value, at: Date.now() });
}
export async function getRefinements(key: string): Promise<ForcedSpan[]> {
  return (await (await db()).get('refinements', key))?.spans ?? [];
}
export async function putRefinements(key: string, spans: ForcedSpan[]): Promise<void> {
  await (await db()).put('refinements', { key, spans });
}

// ---------- glossary ----------
export async function listGlossary(bookId: string): Promise<GlossaryEntry[]> {
  const all = await (await db()).getAllFromIndex('glossary', 'byBook', bookId);
  return all.sort((a, b) => a.kind.localeCompare(b.kind) || a.term.localeCompare(b.term, 'zh'));
}
export async function putGlossary(entry: GlossaryEntry): Promise<void> {
  await (await db()).put('glossary', { ...entry, updatedAt: Date.now() });
}
export async function deleteGlossary(bookId: string, term: string): Promise<void> {
  await (await db()).delete('glossary', [bookId, term]);
}

// ---------- lookup statistics ----------
export async function recordLookup(stat: Omit<LookupStat, 'count' | 'lastAt'>): Promise<void> {
  const d = await db();
  const tx = d.transaction('lookups', 'readwrite');
  const prev = await tx.store.get([stat.bookId, stat.chapter, stat.term]);
  await tx.store.put({ ...stat, count: (prev?.count ?? 0) + 1, lastAt: Date.now() });
  await tx.done;
}
export async function chapterLookups(bookId: string, chapter: number): Promise<LookupStat[]> {
  return (await db()).getAllFromIndex('lookups', 'byBookChapter', [bookId, chapter]);
}
