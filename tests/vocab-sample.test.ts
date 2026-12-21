import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { deleteBook, getBook, listBooks, listGlossary, recordLookup, resetDbConnection, saveProgress } from '../src/lib/db';
import { installSample } from '../src/lib/library';
import { chapterReview, listVocab, matchesQuery, mergeEntry, saveWord, toCsv, type SaveWordInput } from '../src/lib/vocab';
import { SAMPLE_BOOK_ID, SAMPLE_CHAPTER_TITLE, SAMPLE_PARAGRAPHS, sampleAnalysisFor } from '../src/sample/sample';
import { segmentParagraph } from '../src/lib/segment';

const word = (vi: string, sentence = '他在山洞里修炼。'): SaveWordInput => ({
  term: '修炼',
  pinyin: 'xiūliàn',
  meaning: { vi, source: 'sample', addedAt: 1 },
  example: { sentence, bookId: 'b', bookTitle: 'Sách', chapterIndex: 0, chapterTitle: '第一章', paragraph: 0, addedAt: 1 },
});

describe('vocabulary', () => {
  it('merges duplicates while keeping distinct meanings and examples', () => {
    let e = mergeEntry(undefined, word('tu luyện'));
    e = mergeEntry(e, word('Tu luyện')); // same meaning, different case
    e = mergeEntry(e, word('rèn luyện', '他每天修炼。'));
    expect(e.meanings.map((m) => m.vi)).toEqual(['tu luyện', 'rèn luyện']);
    expect(e.examples).toHaveLength(2);
  });

  it('searches by Chinese, pinyin with or without tones, and Vietnamese with or without accents', () => {
    const e = mergeEntry(undefined, word('tu luyện'));
    for (const q of ['修炼', '修', 'xiūliàn', 'xiulian', 'xiu1lian4', 'tu luyện', 'tu luyen', 'TU LUYEN', '山洞']) expect(matchesQuery(e, q)).toBe(true);
    for (const q of ['金丹', 'jindan', 'kim đan']) expect(matchesQuery(e, q)).toBe(false);
  });

  it('exports UTF-8 CSV with a BOM and proper quoting', () => {
    const e = mergeEntry(undefined, { ...word('tu luyện, rèn "luyện"') });
    const csv = toCsv([e]);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('修炼,xiūliàn,"tu luyện, rèn ""luyện""",他在山洞里修炼。');
  });
});

describe('local database', () => {
  beforeEach(async () => {
    await resetDbConnection();
    await new Promise<void>((res) => {
      const r = indexedDB.deleteDatabase('tien-van');
      r.onsuccess = r.onerror = r.onblocked = () => res();
    });
  });

  it('installs the sample once, stores progress and deletes only the chosen book', async () => {
    await installSample();
    await installSample();
    expect((await listBooks()).map((b) => b.id)).toEqual([SAMPLE_BOOK_ID]);
    expect((await listGlossary(SAMPLE_BOOK_ID)).map((g) => g.term)).toContain('青云宗');
    await saveProgress(SAMPLE_BOOK_ID, 0, 3);
    expect((await getBook(SAMPLE_BOOK_ID))!.progress).toMatchObject({ chapter: 0, paragraph: 3 });
    await saveWord({ ...word('tu luyện'), example: { ...word('').example!, bookId: SAMPLE_BOOK_ID } });
    await deleteBook(SAMPLE_BOOK_ID);
    expect(await listBooks()).toEqual([]);
    expect(await listVocab()).toHaveLength(1); // the notebook keeps saved words
  });

  it('builds a chapter review from saved and repeatedly looked-up words (max 5)', async () => {
    await saveWord({ ...word('tu luyện'), example: { ...word('').example!, bookId: 'bk', chapterIndex: 2 } });
    for (const t of ['灵石', '灵石', '金丹', '筑基', '筑基', '玉台', '玉台', '后山', '后山', '弟子', '弟子']) {
      await recordLookup({ bookId: 'bk', chapter: 2, term: t, pinyin: '', sentence: `${t}。`, paragraph: 0 });
    }
    const items = await chapterReview('bk', 2, () => 'nghĩa');
    expect(items).toHaveLength(5);
    expect(items[0]).toMatchObject({ term: '修炼', reason: 'saved', sentence: '他在山洞里修炼。' });
    expect(items.map((i) => i.term)).not.toContain('金丹'); // looked up only once
  });
});

describe('sample chapter', () => {
  it('matches the committed sample text file exactly', () => {
    const lines = readFileSync('sample/sample-chapter.txt', 'utf8').trimEnd().split('\n');
    expect(lines[0]).toBe(SAMPLE_CHAPTER_TITLE);
    expect(lines.slice(1)).toEqual(SAMPLE_PARAGRAPHS.map((p) => p.text));
  });

  it('has authored tokens that reproduce each paragraph and analyses for every sentence', () => {
    for (const p of SAMPLE_PARAGRAPHS) {
      expect(p.tokens.map((t) => t.text).join('')).toBe(p.text);
      for (const s of p.sentences) {
        expect(s.analysis.translationVi.length).toBeGreaterThan(5);
        expect(s.analysis.phrases.length).toBeGreaterThan(0);
        for (const ph of s.analysis.phrases) for (const [a, b] of ph.ranges) expect(s.text.slice(a, b).length).toBe(b - a);
      }
      const forced = p.tokens.filter((t) => t.pinyin).map((t) => ({ start: t.start, end: t.end, pinyin: t.pinyin }));
      expect(segmentParagraph(p.text, { forced }).map((t) => t.text)).toEqual(p.tokens.map((t) => t.text));
    }
  });

  it('covers the acceptance sentences', () => {
    const a = sampleAnalysisFor('天还没亮，他就出发了。')!;
    expect(a.translationVi).toBe('Trời còn chưa sáng thì anh ấy đã lên đường.');
    expect(a.phrases.find((p) => p.text === '还没…就')!.ranges).toHaveLength(2);
    const b = sampleAnalysisFor('他把灵石放在玉台上。')!;
    expect(b.notes[0].bodyVi).toMatch(/把/);
    expect(b.phrases.map((p) => p.text)).toEqual(['他', '把灵石', '放在', '玉台上']);
  });
});
