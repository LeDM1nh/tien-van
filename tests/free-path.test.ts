// The free, offline path: CVDICT parsing, dictionary-aware segmentation, literal glosses,
// rule-based grammar notes and the classic-novel builder.
import { describe, expect, it } from 'vitest';
import { parseChineseNumber, splitLong, stripGutenberg, toChapters } from '../scripts/build-classics';
import { parseCedict, pinyinToMarks, rankEntries, syllableToMarks } from '../src/lib/cvdict';
import { grammarNotes } from '../src/lib/grammar';
import { literalParts, phrasesAround, shortVi } from '../src/lib/literal';
import { segmentParagraph } from '../src/lib/segment';

const SAMPLE_DICT = `# comment line
修煉 修炼 [xiu1 lian4] /(đạo sĩ) tu luyện khổ hạnh/thực hành khổ hạnh/
修煉成仙 修炼成仙 [xiu1 lian4 cheng2 xian1] /luyện khổ hạnh thành tiên/
成仙 成仙 [cheng2 xian1] /thành tiên/
長生不老 长生不老 [chang2 sheng1 bu4 lao3] /trường sinh bất lão/
只見 只见 [zhi3 jian4] /chỉ thấy/
了 了 [le5] /(trợ từ chỉ hành động đã hoàn thành)/
了 了 [liao3] /hoàn thành/biến thể của 瞭|了[liao3]/
一律 一律 [yi1 lu:4] /giống nhau/
世界 世界 [shi4 jie4] /thế giới (LT:個|个[ge4])/
雨村 雨村 [Yu3 cun1] /Vũ Thôn (tên người)/
`;

describe('CVDICT', () => {
  const d = parseCedict(SAMPLE_DICT);
  it('parses entries under simplified and traditional keys with tone marks', () => {
    expect(d.size).toBe(10);
    expect(d.lookup('修煉')[0].simp).toBe('修炼');
    expect(d.lookup('修炼')[0].pinyin).toBe('xiū liàn');
    expect(d.lookup('一律')[0].pinyin).toBe('yī lǜ');
    expect(d.lookup('世界')[0].defs).toEqual(['thế giới']);
    expect(d.hasCommon('雨村')).toBe(false);
    expect(d.hasCommon('只见')).toBe(true);
  });
  it('converts numbered pinyin', () => {
    expect(syllableToMarks('xiu1')).toBe('xiū');
    expect(syllableToMarks('gou3')).toBe('gǒu');
    expect(syllableToMarks('nu:3')).toBe('nǚ');
    expect(syllableToMarks('le5')).toBe('le');
    expect(syllableToMarks('Qi1')).toBe('Qī');
    expect(pinyinToMarks('chang2 sheng1')).toBe('cháng shēng');
  });
  it('ranks the reading that matches the text first', () => {
    expect(rankEntries(d.lookup('了'), 'liǎo')[0].pinyin).toBe('liǎo');
    expect(rankEntries(d.lookup('了'), 'le')[0].pinyin).toBe('le');
  });
  it('keeps dictionary phrases together and joins two-character words', () => {
    const words = segmentParagraph('他在山洞里修炼成仙，只见长生不老。', { dict: d })
      .filter((t) => t.word)
      .map((t) => t.text);
    expect(words).toContain('修炼成仙');
    expect(words).toContain('只见');
    expect(words).toContain('长生不老');
    expect(words).toContain('他');
  });
  it('never breaks forced spans and still reproduces the text exactly', () => {
    const text = '他修炼成仙了。';
    const toks = segmentParagraph(text, { dict: d, forced: [{ start: 1, end: 3 }] });
    expect(toks.map((t) => t.text).join('')).toBe(text);
    expect(toks.find((t) => t.start === 1)?.text).toBe('修炼');
  });
  it('builds a literal gloss and finds longer phrases around a word', () => {
    const toks = segmentParagraph('他修炼成仙了。', { forced: [{ start: 1, end: 3 }] });
    const parts = literalParts(toks, () => null, d);
    expect(parts.find((p) => p.token.text === '修炼')?.gloss?.short).toBe('tu luyện khổ hạnh');
    const i = toks.findIndex((t) => t.text === '修炼');
    expect(phrasesAround(toks, i, d).map((p) => p.text)).toContain('修炼成仙');
  });
  it('shortens definitions', () => {
    expect(shortVi('(đạo sĩ) tu luyện khổ hạnh; thực hành')).toBe('tu luyện khổ hạnh');
    expect(shortVi('(trợ từ chỉ hành động đã hoàn thành)')).toBe('[trợ từ chỉ hành động đã hoàn thành]'.slice(0, 23) + '…');
    expect(shortVi('này, đây')).toBe('này');
  });
});

describe('grammar notes', () => {
  const ids = (s: string) => grammarNotes(s, segmentParagraph(s)).map((n) => n.id);
  it('finds the common patterns', () => {
    expect(ids('天还没亮，他就出发了。')).toEqual(expect.arrayContaining(['haimei-jiu', 'le-final']));
    expect(ids('他把灵石放在玉台上。')).toContain('ba');
    expect(ids('师父的剑被他拿走了。')).toEqual(expect.arrayContaining(['bei', 'de']));
    expect(ids('他在山洞里修炼。')).toContain('locative');
    expect(ids('你去不去？')).toContain('vbuv');
    expect(ids('孔子曰：学而时习之。')).toContain('classical');
    expect(ids('他是昨天来的。')).toContain('shi-de');
  });
  it('gives ranges that point at the pattern words', () => {
    const s = '天还没亮，他就出发了。';
    const n = grammarNotes(s, segmentParagraph(s)).find((x) => x.id === 'haimei-jiu')!;
    expect(n.ranges.map(([a, b]) => s.slice(a, b))).toEqual(['还没', '就']);
  });
  it('stays quiet on a plain sentence', () => {
    expect(ids('我很好。')).toEqual([]);
  });
});

describe('classic-novel builder', () => {
  it('parses chapter numbers in both styles', () => {
    expect(parseChineseNumber('一百二十')).toBe(120);
    expect(parseChineseNumber('四十五')).toBe(45);
    expect(parseChineseNumber('十')).toBe(10);
    expect(parseChineseNumber('一○')).toBe(10);
    expect(parseChineseNumber('一零四')).toBe(104);
  });
  it('strips Gutenberg boilerplate, reflows lines and splits chapters in order', () => {
    const raw = `\uFEFFThe Project Gutenberg EBook of Test\n*** START OF THIS PROJECT GUTENBERG EBOOK TEST ***\nProduced by Someone\n\n第一回　甲乙\n\n　　話說天下大勢，分久必\n合，合久必分。\n　　第二回中提到的事。\n第二回\n丙丁\n　　又一段。\n第二回　重複\n*** END OF THIS PROJECT GUTENBERG EBOOK TEST ***\nlicence text`;
    const body = stripGutenberg(raw);
    expect(body).not.toMatch(/Gutenberg|Produced by|licence/);
    const chapters = toChapters(body, (s) => s.replace(/話說/g, '话说'));
    expect(chapters.map((c) => c.title)).toEqual(['第一回 甲乙', '第二回 丙丁']);
    expect(chapters[0].paragraphs).toEqual(['话说天下大勢，分久必合，合久必分。', '第二回中提到的事。']);
    expect(chapters[1].paragraphs).toEqual(['又一段。第二回重複']);
  });
  it('splits very long paragraphs at sentence ends', () => {
    const p = '甲。'.repeat(400);
    const parts = splitLong(p, 100);
    expect(parts.join('')).toBe(p);
    expect(Math.max(...parts.map((x) => x.length))).toBeLessThanOrEqual(100);
  });
});

describe('dictionary pass and supplementary characters', () => {
  it('never splits a surrogate pair', () => {
    const d = parseCedict('修煉 修炼 [xiu1 lian4] /tu luyện/\n');
    const text = '𠀾𠀾修炼𠀾。';
    const toks = segmentParagraph(text, { dict: d });
    expect(toks.map((t) => t.text).join('')).toBe(text);
    for (const t of toks) expect(t.text).not.toMatch(/^[\uDC00-\uDFFF]|[\uD800-\uDBFF]$/);
  });
});

describe('sentence structure and rough translation', async () => {
  const { analyzeStructure } = await import('../src/lib/structure');
  const { BASIC_POS } = await import('../src/lib/pos');
  const d = parseCedict(SAMPLE_DICT + '灵石 灵石 [ling2 shi2] /linh thạch/\n剑 剑 [jian4] /kiếm/\n师父 师父 [shi1 fu5] /sư phụ/\n山洞 山洞 [shan1 dong4] /hang núi/\n');
  const { offlineGloss } = await import('../src/lib/gloss');
  const ctx = { pos: BASIC_POS, dict: d, offline: (t: string) => offlineGloss(t, {}) };
  const run = (s: string, forced: { start: number; end: number }[] = []) => analyzeStructure(segmentParagraph(s, { dict: d, forced }), ctx);
  it('labels chunks and links them to the verb', () => {
    const st = run('他在山洞里修炼。');
    const roles = st.chunks.filter((c) => c.role !== 'punct').map((c) => `${c.text}:${c.role}`);
    expect(roles).toEqual(['他:subject', '在山洞里:place', '修炼:verb']);
    const verb = st.chunks.findIndex((c) => c.role === 'verb');
    expect(st.relations.map((r) => [st.chunks[r.from].text, r.to === verb, r.labelVi])).toEqual([
      ['他', true, 'ai / cái gì'],
      ['在山洞里', true, 'ở đâu'],
    ]);
  });
  it('moves place and 把 phrases after the verb in the rough translation', () => {
    expect(run('他在山洞里修炼。').roughVi).toBe('Anh ấy tu luyện ở trong hang núi.');
    expect(run('他把灵石放在玉台上。', [{ start: 2, end: 4 }]).roughVi).toMatch(/^Anh ấy đặt linh thạch ở /);
  });
  it('handles 的, 被, final 了 and V不V', () => {
    const st = run('师父的剑被他拿走了。');
    expect(st.chunks[0].inner).toMatchObject({ modifier: '师父的', head: '剑' });
    expect(st.roughVi).toMatch(/^Kiếm của sư phụ bị anh ấy .* rồi\.$/);
    expect(run('你去不去？').roughVi).toMatch(/có đi không\?$/);
  });
});

describe('name detection', async () => {
  const { detectNames } = await import('../src/lib/names');
  const d = parseCedict('张 张 [zhang1] /mở ra; tờ/\n高兴 高兴 [gao1 xing4] /vui/\n长老 长老 [zhang3 lao3] /trưởng lão/\n后山 后山 [hou4 shan1] /núi phía sau/\n');
  const text = '林风走进青云宗。林风看着青云宗的大门，心中高兴。张长老在后山修炼。王说：后山很高。';
  const names = detectNames(text, d);
  it('finds repeated person and sect names and names before a title', () => {
    expect(names.get('林风')).toBe('person');
    expect(names.get('青云宗')).toBe('place');
    expect(names.get('张')).toBe('person');
  });
  it('ignores ordinary words, partial names and glossary terms', () => {
    expect(names.has('云宗')).toBe(false);
    expect(names.has('后山')).toBe(false);
    expect(names.has('高兴')).toBe(false);
    expect(detectNames(text, d, ['林风']).has('林风')).toBe(false);
  });
});
