import 'fake-indexeddb/auto';
import { gunzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { exportBackup, importBackup } from '../src/lib/backup';
import { getKnownWords, listBooks, resetDbConnection, saveBook, setKnownWords } from '../src/lib/db';
import { hskLabel, hskWordsUpTo, parseHsk } from '../src/lib/hsk';
import { chapterStats, toneOf, wordStatus } from '../src/lib/progress';
import { segmentParagraph } from '../src/lib/segment';
import { intervalLabel, isDue, isMature, previewIntervals, rate } from '../src/lib/srs';
import { dailyQueue, listVocab, mergeEntry, rateWord, saveWord, toAnkiTsv, type SaveWordInput } from '../src/lib/vocab';
import { buildHsk } from '../scripts/build-hsk';

const DAY = 86_400_000;
const word = (term: string, vi: string, sentence: string): SaveWordInput => ({
  term,
  pinyin: 'x',
  meaning: { vi, source: 'offline', addedAt: 1 },
  example: { sentence, bookId: 'b', bookTitle: 'Tây Du Ký', chapterIndex: 0, chapterTitle: '第一回', paragraph: 0, addedAt: 1 },
});

beforeEach(async () => {
  await resetDbConnection();
  indexedDB.deleteDatabase('tien-van');
});

describe('HSK levels', () => {
  const data = readFileSync('public/data/hsk/hsk30.txt.gz');
  const text = gunzipSync(data).toString('utf8');
  const hsk = parseHsk(text);

  it('ships the HSK 3.0 list with the expected levels', () => {
    expect(hsk.size).toBeGreaterThan(10_000);
    expect(hsk.get('爱好')).toBe(1);
    expect(hsk.get('修炼')).toBeUndefined();
    expect(hskLabel(7)).toBe('HSK 7–9');
    const upTo2 = hskWordsUpTo(text, 2);
    expect(upTo2).toContain('爸爸');
    expect(upTo2.every((w) => (hsk.get(w) ?? 9) <= 2)).toBe(true);
  });

  it('keeps the lowest new-HSK level and ignores old-HSK levels', () => {
    const out = buildHsk(JSON.stringify([{ s: '好', l: ['n2', 'n1', 'o1'] }, { s: '旧', l: ['o3'] }, { s: 'abc', l: ['n1'] }]));
    expect(out).toBe('好\t1\n');
  });
});

describe('spaced repetition (FSRS)', () => {
  it('schedules further out for easier answers and brings forgotten words back soon', () => {
    const now = Date.UTC(2026, 0, 1);
    const p = previewIntervals(null, now);
    expect(p[1]).toMatch(/phút/);
    const good = rate(null, 3, now);
    const easy = rate(null, 4, now);
    expect(easy.due).toBeGreaterThan(good.due);
    // Remembering it again and again pushes it to weeks and then counts as known.
    let card = easy;
    let t = now;
    for (let i = 0; i < 5; i++) {
      t = card.due;
      card = rate(card, 3, t);
    }
    expect(card.due - t).toBeGreaterThan(21 * DAY);
    expect(isMature(card)).toBe(true);
    const lapsed = rate(card, 1, card.due);
    expect(lapsed.lapses).toBe(1);
    expect(lapsed.due - card.due).toBeLessThan(DAY);
    expect(isDue(lapsed, card.due + DAY)).toBe(true);
  });

  it('formats intervals in Vietnamese', () => {
    expect(intervalLabel(5 * 60_000)).toBe('5 phút');
    expect(intervalLabel(3 * DAY)).toBe('3 ngày');
    expect(intervalLabel(90 * DAY)).toBe('3 tháng');
  });

  it('builds a daily queue of due words first, then a limited number of new words', async () => {
    await saveWord(word('修炼', 'tu luyện', '他在山洞里修炼。'));
    await saveWord(word('灵气', 'linh khí', '灵气涌入体内。'));
    await saveWord(word('师父', 'sư phụ', '师父笑了。'));
    await rateWord('修炼|x', 3, Date.now() - 30 * DAY);
    const vocab = await listVocab();
    const q = dailyQueue(vocab, Date.now(), 1);
    expect(q[0].term).toBe('修炼');
    expect(q).toHaveLength(2);
  });
});

describe('word status and chapter statistics', () => {
  it('counts known words, learning words and new words by HSK level, skipping names', () => {
    const toks = segmentParagraph('林风说：我爱好修炼，我爱好读书。');
    const hsk = parseHsk('爱好\t1\n读书\t1\n我\t1\n说\t1\n');
    const vocab = new Map([['修炼', { srs: null }]]);
    const known = new Set(['我', '说']);
    expect(wordStatus('修炼', { known, vocab })).toBe('learning');
    const st = chapterStats([toks], { known, vocab }, { skip: (t) => t === '林风', hsk });
    const words = toks.filter((t) => t.word && t.text !== '林风').length;
    expect(st.words).toBe(words);
    expect(st.knownWords).toBe(toks.filter((t) => known.has(t.text)).length);
    expect(st.learningWords).toBe(1);
    expect(st.topNew[0].term).toBe('爱好');
    expect(st.topNew[0].count).toBe(2);
    expect(st.newByLevel[1]).toBeGreaterThanOrEqual(1);
  });

  it('reads tones from tone marks', () => {
    expect(['mā', 'má', 'mǎ', 'mà', 'ma'].map(toneOf)).toEqual([1, 2, 3, 4, 5]);
  });
});

describe('Anki export', () => {
  it('writes tab-separated notes with a bolded and a blanked example sentence', () => {
    const e = mergeEntry(undefined, word('修炼', 'tu luyện', '他在山洞里修炼<秘法>。'));
    const tsv = toAnkiTsv([e]);
    const lines = tsv.trim().split('\n');
    expect(lines[0]).toBe('#separator:tab');
    const cols = lines[lines.length - 1].split('\t');
    expect(cols).toHaveLength(6);
    expect(cols[0]).toBe('修炼');
    expect(cols[3]).toBe('他在山洞里<b>修炼</b>&lt;秘法&gt;。');
    expect(cols[4]).toBe('他在山洞里＿＿&lt;秘法&gt;。');
    expect(cols[5]).toBe('tien-van tien-van::Tây_Du_Ký');
  });
});

describe('backup and restore', () => {
  it('round-trips books, vocabulary and known words, merging known words', async () => {
    await saveBook(
      { id: 'b1', title: 'Truyện', source: 'paste', createdAt: 1, chapterTitles: ['一'], chapterSizes: [1], progress: null },
      [{ title: '一', paragraphs: ['山。'] }],
    );
    await saveWord(word('修炼', 'tu luyện', '他在山洞里修炼。'));
    await setKnownWords(['我']);
    const json = JSON.stringify(await exportBackup());

    await resetDbConnection();
    indexedDB.deleteDatabase('tien-van');
    await setKnownWords(['你']);
    const r = await importBackup(json);
    expect(r).toEqual({ books: 1, vocab: 1, glossary: 0 });
    expect((await listBooks()).map((b) => b.id)).toEqual(['b1']);
    expect((await listVocab())[0].term).toBe('修炼');
    expect((await getKnownWords()).sort()).toEqual(['你', '我']);
  });

  it('rejects files that are not Tiên Văn backups', async () => {
    await expect(importBackup('not json')).rejects.toThrow(/JSON/);
    await expect(importBackup('{"format":"other"}')).rejects.toThrow(/sao lưu/);
  });
});

describe('traditional characters on import', () => {
  it('converts traditional books to simplified and leaves simplified books unchanged', async () => {
    const { simplifyIfTraditional } = await import('../src/lib/importers/script');
    const trad = { title: '修煉', source: 'paste' as const, chapters: [{ title: '第一章 入門', paragraphs: ['他看見長老站在臺階上，手裡拿著一塊靈石。'] }] };
    const r = await simplifyIfTraditional(trad);
    expect(r.converted).toBe(true);
    expect(r.book.title).toBe('修炼');
    expect(r.book.chapters[0].paragraphs[0]).toBe('他看见长老站在台阶上，手里拿着一块灵石。');
    const simp = { ...trad, chapters: [{ title: '第一章', paragraphs: ['他看见长老站在台阶上，手里拿着一块灵石。'] }] };
    expect((await simplifyIfTraditional(simp)).converted).toBe(false);
  });
});

describe('library by HSK level', () => {
  it('records the level each work actually has, and files are clean', async () => {
    const { LIBRARY } = await import('../shared/classics');
    const { textDifficulty, LEVEL_BANDS } = await import('../src/lib/difficulty');
    const hsk = parseHsk(gunzipSync(readFileSync('public/data/hsk/hsk30.txt.gz')).toString('utf8'));
    const levels = LIBRARY.map((w) => w.level);
    expect(levels).toEqual([...levels].sort((a, b) => a - b));
    for (const w of LIBRARY) {
      const book = JSON.parse(gunzipSync(readFileSync(`public/data/classics/${w.id}.json.gz`)).toString('utf8'));
      expect(book.chapters, w.id).toHaveLength(w.chapterCount);
      expect(textDifficulty(book.chapters.flatMap((c: { paragraphs: string[] }) => c.paragraphs), hsk).level, w.id).toBe(w.level);
      const all = JSON.stringify(book.chapters);
      if (['nahan', 'zhaohua', 'chenlun', 'laocan'].includes(w.id)) expect(all, w.id).not.toMatch(/Gutenberg|□注释|打字：|[\u3041-\u3096]|<img/);
      if (w.kind === 'news') {
        expect(all, w.id).not.toMatch(/\{\{|\}\}|\[\[|<ref|thumb\||[A-Za-z]+px/);
        for (const c of book.chapters) expect(c.paragraphs.at(-1), w.id).toMatch(/^— Nguồn: (?=.*Wikinews)(?=.*CC BY)(?=.*oldid=\d+)/);
      }
      expect(LEVEL_BANDS.some((b) => b.levels.includes(w.level)), w.id).toBe(true);
    }
    // Real works only: public-domain books from Project Gutenberg, or Wikinews reports pinned by revision.
    for (const w of LIBRARY) {
      if (w.kind === 'news') expect((w as { articles?: { revid: number }[] }).articles?.every((a) => a.revid > 0), w.id).toBe(true);
      else expect(w.gutenbergId, w.id).toBeGreaterThan(0);
    }
  });

  it('cleans Wikinews wikitext into paragraphs', async () => {
    const { cleanWikinews } = await import('../scripts/build-news');
    const raw = [
      '{{Infobox|a={{nested|b}}}}{{date|2024年2月2日}}',
      "'''东京'''2月1日电，[[JR东日本]]一列[[列车|火车]]开着门发车。<ref>{{source|url=x}}</ref>",
      '[[File:Train.jpg|thumb|left|350px|车掌[[确认]]安全]]',
      '=== 没有人受伤 ===',
      '列车晚点45秒，{{w|北陆本线|北陆线}}也曾发生。[https://example.com 报道]',
      '== 消息來源 ==',
      '*{{source|url=https://example.com|title=新闻}}',
      '[[Category:交通]]',
    ].join('\n');
    expect(cleanWikinews(raw)).toEqual({
      date: '2024年2月2日',
      paragraphs: ['东京2月1日电，JR东日本一列火车开着门发车。', '没有人受伤', '列车晚点45秒，北陆线也曾发生。报道'],
    });
    expect(cleanWikinews('没有日期的页面')).toBeNull();
  });

  it('rates simple text easier than literary text', async () => {
    const { textDifficulty } = await import('../src/lib/difficulty');
    const hsk = parseHsk('我\t1\n今天\t1\n很\t1\n高兴\t1\n朋友\t1\n来\t1\n家\t1\n吃饭\t1\n的\t1\n');
    expect(textDifficulty(['我今天很高兴，朋友来我家吃饭。'], hsk).level).toBe(1);
    expect(textDifficulty(['子曰学而时习之不亦说乎'], hsk).level).toBe(8);
  });
});
