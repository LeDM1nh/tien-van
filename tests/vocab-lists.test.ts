import { pinyin } from 'pinyin-pro';
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { BUILDERS } from '../src/data/builders';
import { EVERYDAY } from '../src/data/everyday';
import { SENTENCE_LEVELS } from '../src/data/sentences';

// Readings where pinyin-pro differs: 谁 shéi (spoken); 了, 着, 得, 地 as particles.
const READING: Record<string, string[]> = { 谁: ['shéi'], 了: ['le'], 着: ['zhe'], 得: ['de'], 地: ['de'] };

describe.each([
  ['everyday', EVERYDAY],
  ['sentence-building', BUILDERS],
])('%s vocabulary', (_name, groups) => {
  const all = groups.flatMap((g) => g.words);
  it('has one pinyin syllable per character, matching pinyin-pro', () => {
    for (const x of all) {
      expect(x.py.split(' '), x.zh).toHaveLength([...x.zh].length);
      // A neutral tone in the list (玻璃 bō li, 尺寸 chǐ cun) may be a full tone in pinyin-pro.
      const strip = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const ref = READING[x.zh] ?? pinyin(x.zh, { type: 'array', toneSandhi: false });
      x.py.split(' ').forEach((syl, i) => {
        if (syl !== ref[i]) expect(syl, `${x.zh}: ${x.py} vs ${ref.join(' ')}`).toBe(strip(ref[i]));
      });
    }
  });
  it('has no duplicate words and every example sentence uses its word', () => {
    const words = all.map((x) => x.zh);
    expect(new Set(words).size).toBe(words.length);
    for (const x of all) if (x.example) expect(x.example.zh, x.zh).toContain(x.zh);
  });

  it('has a full Hán Việt reading for every word (one syllable per character)', async () => {
    const { hanVietSync, loadHanViet } = await import('../src/lib/hanviet');
    await loadHanViet();
    for (const x of all) expect(hanVietSync(x.zh, x.py.split(' '))?.split(' '), x.zh).toHaveLength([...x.zh].length);
    expect(hanVietSync('施工', ['shī', 'gōng'])).toBe('thi công');
    expect(hanVietSync('判断', ['pàn', 'duàn'])).toBe('phán đoạn');
    expect(hanVietSync('女儿', ['nǚ', 'ér'])).toBe('nữ nhi');
    expect(hanVietSync('绿色', ['lǜ', 'sè'])).toBe('lục sắc');
  });
});

describe('sentence patterns', () => {
  const patterns = SENTENCE_LEVELS.flatMap((l) => l.patterns);
  it('have unique ids, at least two examples each, and exercises that can be solved', async () => {
    const { shuffleChunks } = await import('../src/components/SentencesPage');
    expect(new Set(patterns.map((p) => p.id)).size).toBe(patterns.length);
    for (const p of patterns) {
      expect(p.examples.length, p.id).toBeGreaterThanOrEqual(2);
      for (const e of p.examples) {
        const chunks = e.zh.split('/');
        expect(chunks.length, e.zh).toBeGreaterThanOrEqual(2);
        expect(chunks.every((c) => /\p{Script=Han}/u.test(c)), e.zh).toBe(true);
        expect(e.zh, e.zh).toMatch(/[。？！]$/);
        const order = shuffleChunks(chunks);
        expect([...order].sort((a, b) => a - b)).toEqual(chunks.map((_, i) => i));
        expect(order.map((i) => chunks[i]).join(''), e.zh).not.toBe(chunks.join(''));
      }
    }
  });
  it('only reference real-speaker recordings that exist', async () => {
    const { parseAudioIndex } = await import('../src/lib/humanAudio');
    const index = parseAudioIndex(gunzipSync(readFileSync('public/data/audio/audio-cmn.txt.gz')).toString('utf8'));
    for (const p of patterns) if (p.audio) expect(index.words.has(p.audio), p.id).toBe(true);
  });
});

describe('real-speaker recordings', () => {
  it('pick the syllable recording for single characters and the word recording for words', async () => {
    const { parseAudioIndex, recordingPath, recordingPaths } = await import('../src/lib/humanAudio');
    const index = parseAudioIndex(gunzipSync(readFileSync('public/data/audio/audio-cmn.txt.gz')).toString('utf8'));
    expect(index.words.size).toBeGreaterThan(8000);
    expect(index.syllables.size).toBeGreaterThan(1600);
    expect(recordingPath(index, '行', 'háng')).toBe('syllabs/cmn-hang2.mp3');
    expect(recordingPath(index, '行', 'xíng')).toBe('syllabs/cmn-xing2.mp3');
    expect(recordingPath(index, '去', 'qù')).toBe('syllabs/cmn-qu4.mp3');
    expect(recordingPath(index, '女', 'nǚ')).toBe('syllabs/cmn-nv3.mp3');
    expect(recordingPath(index, '工程师', 'gōng chéng shī')).toBe('hsk/cmn-工程师.mp3');
    // No word recording: the same speaker reads the syllables, with spoken tone changes.
    expect(recordingPaths(index, '修炼', 'xiū liàn')).toEqual(['syllabs/cmn-xiu1.mp3', 'syllabs/cmn-lian4.mp3']);
    expect(recordingPaths(index, '你好', 'nǐ hǎo')).toEqual(['syllabs/cmn-ni2.mp3', 'syllabs/cmn-hao3.mp3']);
    expect(recordingPaths(index, '不客气', 'bù kè qi')).toEqual(['syllabs/cmn-bu2.mp3', 'syllabs/cmn-ke4.mp3', 'syllabs/cmn-qi4.mp3']);
    expect(recordingPaths(index, '一下', 'yī xià')?.[0]).toBe('hsk/cmn-一下.mp3');
    expect(recordingPaths(index, '一共', undefined)).toEqual(['hsk/cmn-一共.mp3']);
    expect(recordingPaths(index, '修炼')).toBeNull();
    const { GUIDE_SYLLABLES } = await import('../src/components/BeginnerGuide');
    for (const k of GUIDE_SYLLABLES) expect(index.syllables.has(k), k).toBe(true);
    expect(recordingPath(index, '。')).toBeNull();
  });
});
