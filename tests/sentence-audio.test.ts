import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { lessonSentences } from '../scripts/list-sentence-audio';
import { pickMandarinVoice } from '../src/lib/speech';
import { sentenceKey } from '../src/lib/ttsKey';

const dir = 'public/data/audio/sentences';

describe('pre-generated lesson sentences', () => {
  const index = new Set(readFileSync(`${dir}/index.txt`, 'utf8').split('\n').filter(Boolean));

  it('has a clip for every example sentence in the lessons', () => {
    const missing = lessonSentences().filter((s) => !index.has(sentenceKey(s)) || !existsSync(`${dir}/${sentenceKey(s)}.mp3`));
    expect(missing, 'run scripts/build-sentence-audio.py again').toEqual([]);
  });

  it('keys sentences the same way every time, ignoring outer spaces', () => {
    expect(sentenceKey('我喝咖啡。')).toBe(sentenceKey(' 我喝咖啡。 '));
    expect(sentenceKey('我喝咖啡。')).not.toBe(sentenceKey('我喝茶。'));
    expect(sentenceKey('我喝咖啡。')).toMatch(/^[0-9a-f]{8}$/);
  });
});

describe('device voice for the reader', () => {
  const v = (name: string, lang: string, localService = true) => ({ name, lang, localService, default: false, voiceURI: name }) as SpeechSynthesisVoice;

  it('prefers a neural Mandarin voice over an older one', () => {
    const list = [v('Microsoft Huihui', 'zh-CN'), v('Microsoft Xiaoxiao Online (Natural) - Chinese (Mainland)', 'zh-CN', false)];
    expect(pickMandarinVoice(list)?.name).toMatch(/Xiaoxiao/);
  });

  it('never trades Mainland Mandarin for a better-sounding Taiwan or Cantonese voice', () => {
    const list = [v('Tingting', 'zh-CN'), v('Microsoft HsiaoChen Online (Natural)', 'zh-TW', false), v('Sinji (Enhanced)', 'zh-HK')];
    expect(pickMandarinVoice(list)?.name).toBe('Tingting');
  });

  it('keeps the first voice when none is better', () => {
    expect(pickMandarinVoice([v('A', 'zh-CN'), v('B', 'zh-CN')])?.name).toBe('A');
  });
});
