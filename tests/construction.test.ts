import { pinyin } from 'pinyin-pro';
import { describe, expect, it } from 'vitest';
import { CONSTRUCTION } from '../src/data/construction';

describe('construction vocabulary', () => {
  const all = CONSTRUCTION.flatMap((g) => g.words);
  it('has one pinyin syllable per character, matching pinyin-pro', () => {
    for (const x of all) {
      expect(x.py.split(' '), x.zh).toHaveLength([...x.zh].length);
      // A neutral tone in the list (玻璃 bō li, 尺寸 chǐ cun) may be a full tone in pinyin-pro.
      const strip = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      // pinyin-pro reads 卷 as juàn here; the tool is a 卷尺 juǎnchǐ (rolled ruler).
      const ref = x.zh === '卷尺' ? ['juǎn', 'chǐ'] : pinyin(x.zh, { type: 'array' });
      x.py.split(' ').forEach((syl, i) => {
        if (syl !== ref[i]) expect(syl, `${x.zh}: ${x.py} vs ${ref.join(' ')}`).toBe(strip(ref[i]));
      });
    }
  });
  it('has no duplicate words and every example is on the page', () => {
    const words = all.map((x) => x.zh);
    expect(new Set(words).size).toBe(words.length);
    for (const x of all) for (const e of x.examples ?? []) expect(words, `${x.zh} → ${e}`).toContain(e);
  });

  it('has a full Hán Việt reading for every word (one syllable per character)', async () => {
    const { hanVietSync, loadHanViet } = await import('../src/lib/hanviet');
    await loadHanViet();
    for (const x of all) expect(hanVietSync(x.zh, x.py.split(' '))?.split(' '), x.zh).toHaveLength([...x.zh].length);
    expect(hanVietSync('施工', ['shī', 'gōng'])).toBe('thi công');
    expect(hanVietSync('判断', ['pàn', 'duàn'])).toBe('phán đoạn');
  });
});
