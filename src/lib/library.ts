// Adding books (imported files, pasted text, the built-in sample) to the local library.
import { SAMPLE_BOOK_ID, SAMPLE_CHAPTER_TITLE, SAMPLE_GLOSSARY, SAMPLE_PARAGRAPHS, SAMPLE_TITLE } from '../sample/sample';
import { getBook, getMeta, newId, putGlossary, saveBook, setMeta, type BookMeta } from './db';
import type { ImportedBook } from './importers';
import { textDifficulty } from './difficulty';
import { loadHsk } from './hsk';

export async function addImportedBook(book: ImportedBook): Promise<BookMeta> {
  const meta: BookMeta = {
    id: newId(),
    title: book.title,
    source: book.source,
    createdAt: Date.now(),
    chapterTitles: book.chapters.map((c) => c.title),
    chapterSizes: book.chapters.map((c) => c.paragraphs.length),
    progress: null,
  };
  // Estimate the book's HSK level from its text, when the HSK list can be loaded.
  const hsk = typeof document !== 'undefined' ? await loadHsk().catch(() => null) : null;
  if (hsk) meta.level = textDifficulty(book.chapters.flatMap((c) => c.paragraphs), hsk).level;
  await saveBook(meta, book.chapters);
  return meta;
}

export async function installSample(force = false): Promise<void> {
  if (!force && ((await getMeta<boolean>('sampleInstalled')) || (await getBook(SAMPLE_BOOK_ID)))) return;
  const paragraphs = SAMPLE_PARAGRAPHS.map((p) => p.text);
  await saveBook(
    {
      id: SAMPLE_BOOK_ID,
      title: SAMPLE_TITLE,
      source: 'sample',
      createdAt: Date.now(),
      chapterTitles: [SAMPLE_CHAPTER_TITLE],
      chapterSizes: [paragraphs.length],
      progress: null,
      sample: true,
    },
    [{ title: SAMPLE_CHAPTER_TITLE, paragraphs }],
  );
  for (const g of SAMPLE_GLOSSARY) {
    await putGlossary({ bookId: SAMPLE_BOOK_ID, term: g.term, vi: g.vi, kind: g.kind, note: g.note, updatedAt: Date.now() });
  }
  await setMeta('sampleInstalled', true);
}
