import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { foldForSearch, locateParts, sentenceAt, splitSentences } from '../shared/text';
import { findTermSpans, joinSyllables, segmentParagraph, tokenAt } from '../src/lib/segment';
import { CULTIVATION_TERMS } from '../src/lib/dict';
import { toNumbered } from '../src/lib/hanviet';

const texts = (s: string) => segmentParagraph(s, { terms: CULTIVATION_TERMS }).map((t) => t.text);

describe('segmentation', () => {
  it('segments the reference sentence by meaning', () => {
    expect(texts('他在山洞里修炼。')).toEqual(['他', '在', '山洞', '里', '修炼', '。']);
  });

  it('keeps cultivation terms together', () => {
    const t = texts('他把灵石放在玉台上，准备筑基，结成金丹。');
    expect(t).toContain('灵石');
    expect(t).toContain('筑基');
    expect(t).toContain('金丹');
  });

  it('never changes characters, punctuation or order (including supplementary-plane characters)', () => {
    const samples = [
      '他在山洞里修炼。',
      '师父说过：“只要坚持修炼，你一定能筑基。”',
      '𠀾字ABC 123，混合text！……',
      readFileSync('tests/fixtures/long-single-chapter.txt', 'utf8').split('\n')[3],
    ];
    for (const s of samples) {
      const toks = segmentParagraph(s, { terms: CULTIVATION_TERMS });
      expect(toks.map((t) => t.text).join('')).toBe(s);
      let pos = 0;
      for (const t of toks) {
        expect(t.start).toBe(pos);
        expect(s.slice(t.start, t.end)).toBe(t.text);
        pos = t.end;
      }
      expect(pos).toBe(s.length);
    }
  });

  it('gives punctuation no pinyin and words tone-marked pinyin', () => {
    const toks = segmentParagraph('天还没亮，他就出发了。');
    for (const t of toks) {
      if (t.word) expect(t.pinyin).toMatch(/[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]|le|de|ge|ma|ne/);
      else expect(t.pinyin).toBe('');
    }
    const supp = segmentParagraph('𠀾字');
    expect(supp.map((t) => t.text).join('')).toBe('𠀾字');
  });

  it('applies forced spans (refinements) with pinyin overrides', () => {
    const toks = segmentParagraph('天还没亮，他就出发了。', { forced: [{ start: 2, end: 3 }, { start: 3, end: 4, pinyin: 'liàng' }] });
    expect(toks.map((t) => t.text)).toEqual(expect.arrayContaining(['没', '亮']));
    expect(toks.find((t) => t.text === '亮')!.pinyin).toBe('liàng');
  });

  it('uses contextual readings for polyphonic characters', () => {
    const toks = segmentParagraph('长老说这把长剑太重了。');
    const zhang = toks.find((t) => t.text.includes('长老'))!;
    expect(zhang.syllables[0]).toBe('zhǎng');
    const chang = toks.find((t) => t.text.includes('长剑') || t.text === '长')!;
    expect(chang.syllables[0]).toBe('cháng');
  });

  it('finds override terms longest-first', () => {
    expect(findTermSpans('他吸收了天地灵气', ['灵气', '天地灵气', '天地'])).toEqual([{ start: 4, end: 8 }]);
  });

  it('joins syllables with apostrophes where needed and maps offsets', () => {
    expect(joinSyllables(['xiū', 'liàn'])).toBe('xiūliàn');
    expect(joinSyllables(['xī', 'ān'])).toBe("xī'ān");
    const toks = segmentParagraph('他在山洞里修炼。');
    expect(toks[tokenAt(toks, 5)].text).toBe('修炼');
    expect(toks[tokenAt(toks, 6)].text).toBe('修炼');
    expect(toks[tokenAt(toks, 4)].text).toBe('里');
  });
});

describe('text helpers', () => {
  it('splits sentences losslessly', () => {
    const p = '天还没亮，他就出发了。山路很窄，雾也很浓。师父说：“好！”然后走了';
    const s = splitSentences(p);
    expect(s.map((x) => x.text).join('')).toBe(p);
    expect(s.map((x) => x.text)).toEqual(['天还没亮，他就出发了。', '山路很窄，雾也很浓。', '师父说：“好！”', '然后走了']);
    expect(sentenceAt(p, 12).text).toBe('山路很窄，雾也很浓。');
  });

  it('locates discontinuous constructions as multiple ranges', () => {
    expect(locateParts('天还没亮，他就出发了。', ['还没', '就'])).toEqual([
      [1, 3],
      [6, 7],
    ]);
    expect(locateParts('天还没亮', ['就'])).toBeNull();
  });

  it('folds Vietnamese accents and pinyin tones for search', () => {
    expect(foldForSearch('Tu luyện')).toBe('tuluyen');
    expect(foldForSearch('xiūliàn')).toBe('xiulian');
    expect(foldForSearch('xiu1 lian4')).toBe('xiulian');
    expect(foldForSearch('Đường núi')).toBe('duongnui');
  });

  it('converts tone marks to numbered pinyin for Hán Việt lookup', () => {
    expect(toNumbered('liàn')).toBe('lian4');
    expect(toNumbered('le')).toBe('le5');
    expect(toNumbered('lǜ')).toBe('lv4');
  });
});
