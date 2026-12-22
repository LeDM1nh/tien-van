// Real Mandarin speakers instead of the browser's synthetic voice. Recordings: audio-cmn
// (https://github.com/hugolpz/audio-cmn, CC BY-SA 4.0): 8,596 HSK words and characters read by Yue Tan
// and 1,679 syllables (every syllable in every tone) read by Chen Wang. Only the small index of
// available recordings is bundled; each recording is streamed from the pinned commit when played.
// A word without its own recording is read syllable by syllable by the same speakers; only text that
// cannot be read that way falls back to the browser's voice.
import { pinyin as pinyinPro } from 'pinyin-pro';
import { fetchGzipText } from './gz';
import { toNumbered } from './hanviet';
import { speakMandarin, stopSpeaking, type SpeechStatus } from './speech';

export const AUDIO_CMN_COMMIT = '3b48e380c5eb5d23c1d3d815d52c182a812c81c8';
export const AUDIO_BASES = [
  `https://cdn.jsdelivr.net/gh/hugolpz/audio-cmn@${AUDIO_CMN_COMMIT}/24k-abr/`,
  `https://raw.githubusercontent.com/hugolpz/audio-cmn/${AUDIO_CMN_COMMIT}/24k-abr/`,
];
export const AUDIO_CREDIT = 'Giọng đọc người thật: Yue Tan, Chen Wang (audio-cmn, CC BY-SA 4.0)';

export interface AudioIndex {
  words: Set<string>;
  syllables: Set<string>;
}

export function parseAudioIndex(text: string): AudioIndex {
  const words = new Set<string>();
  const syllables = new Set<string>();
  for (const line of text.split('\n')) {
    const [kind, value] = line.split('\t');
    if (kind === 'w' && value) words.add(value);
    else if (kind === 's' && value) syllables.add(value);
  }
  return { words, syllables };
}

let indexPromise: Promise<AudioIndex | null> | null = null;
export function loadAudioIndex(): Promise<AudioIndex | null> {
  indexPromise ??= fetchGzipText(new URL('data/audio/audio-cmn.txt.gz', document.baseURI).href)
    .then(parseAudioIndex)
    .catch(() => {
      indexPromise = null;
      return null;
    });
  return indexPromise;
}

/** "jū" → ["ju1", "jv1"]: audio-cmn spells ü as v, also after j, q, x and y. */
function syllableKeys(syllable: string): string[] {
  const n = /\d$/.test(syllable) ? syllable : toNumbered(syllable.trim());
  const alt = n.replace(/^([jqxy])u/, '$1v');
  return alt === n ? [n] : [n, alt];
}

/** Spoken tone changes for syllables read one by one: 3-3 → 2-3, 不 before tone 4 → bú, 一 before a tone. */
export function applySandhi(han: string[], numbered: string[]): string[] {
  const out = [...numbered];
  const tone = (s: string) => Number(s.slice(-1));
  for (let i = 0; i < out.length - 1; i++) {
    const next = tone(out[i + 1]);
    if (han[i] === '不' && out[i] === 'bu4' && next === 4) out[i] = 'bu2';
    else if (han[i] === '一' && out[i] === 'yi1') out[i] = next === 4 ? 'yi2' : next >= 1 && next <= 3 ? 'yi4' : out[i];
    else if (tone(out[i]) === 3 && next === 3) out[i] = out[i].slice(0, -1) + '2';
  }
  return out;
}

/**
 * Recordings that say a word, in order, or null. A single character is read from the syllable
 * recordings when its reading is known (so 行 háng and 行 xíng both sound right); a word uses the word
 * recording, or else its syllables read one by one (with spoken tone changes) by the same real speaker.
 */
export function recordingPaths(index: AudioIndex, term: string, pinyin?: string): string[] | null {
  const han = [...term].filter((c) => /\p{Script=Han}/u.test(c));
  if (!han.length) return null;
  const syllables = pinyin?.trim().split(/\s+/).filter(Boolean) ?? [];
  if (han.length > 1 && index.words.has(han.join(''))) return [`hsk/cmn-${han.join('')}.mp3`];
  if (syllables.length === han.length && han.length <= 6) {
    const keys = applySandhi(
      han,
      syllables.map((s) => toNumbered(s)),
    ).map(
      (n, i) =>
        syllableKeys(n).find((k) => index.syllables.has(k)) ??
        // Few neutral-tone syllables were recorded: read 气 in 客气 with its own tone (qì) instead.
        (n.endsWith('5') ? syllableKeys(pinyinPro(han[i], { toneType: 'num', toneSandhi: false }).replace(/0$/, '5')).find((k) => index.syllables.has(k)) : undefined),
    );
    if (keys.every(Boolean)) return keys.map((k) => `syllabs/cmn-${k}.mp3`);
  }
  return han.length === 1 && index.words.has(han[0]) ? [`hsk/cmn-${han[0]}.mp3`] : null;
}

/** The first recording of a word (see recordingPaths). */
export function recordingPath(index: AudioIndex, term: string, pinyin?: string): string | null {
  const paths = recordingPaths(index, term, pinyin);
  return paths && paths.length === 1 ? paths[0] : (paths?.[0] ?? null);
}

let current: HTMLAudioElement | null = null;

export function playUrl(url: string): Promise<boolean> {
  return new Promise((resolve) => {
    current?.pause();
    const a = new Audio(url);
    current = a;
    let settled = false;
    const done = (ok: boolean) => {
      if (!settled) {
        settled = true;
        resolve(ok);
      }
    };
    a.addEventListener('ended', () => done(true));
    a.addEventListener('error', () => done(false));
    a.play().catch(() => done(false));
    // A playing clip that is interrupted by the next one still counts as played.
    a.addEventListener('pause', () => a.currentTime > 0 && done(true));
  });
}

export type WordSpeech = SpeechStatus & { voice?: 'human' | 'synthetic' };

/**
 * Say a word: a real speaker's recording when there is one, otherwise the browser's voice.
 * `pinyin` is the word's reading with syllables separated by spaces (needed for single characters).
 */
export async function speakWord(term: string, pinyin?: string): Promise<WordSpeech> {
  stopSpeaking();
  const index = await loadAudioIndex();
  const paths = index && recordingPaths(index, term, pinyin);
  if (paths && (await playSequence(paths))) return { ok: true, voice: 'human' };
  const r = await speakMandarin(term, false);
  return r.ok ? { ok: true, voice: 'synthetic' } : r;
}

/** Play recordings one after another, each from the first base that works. */
async function playSequence(paths: string[]): Promise<boolean> {
  let base = 0;
  for (const p of paths) {
    while (base < AUDIO_BASES.length && !(await playUrl(AUDIO_BASES[base] + encodeURI(p)))) base++;
    if (base >= AUDIO_BASES.length) return false;
  }
  return true;
}

/** Play a recording by its audio-cmn name, e.g. a pattern such as "一_就_". False when it cannot play. */
export async function playRecording(name: string): Promise<boolean> {
  stopSpeaking();
  const index = await loadAudioIndex();
  if (!index?.words.has(name)) return false;
  return playSequence([`hsk/cmn-${name}.mp3`]);
}

/** Play syllable recordings by key ("ma1", "lv4"); false when one is missing or cannot play. */
export async function playSyllables(keys: string[]): Promise<boolean> {
  stopSpeaking();
  const index = await loadAudioIndex();
  if (!index) return false;
  const found = keys.map((k) => syllableKeys(k).find((x) => index.syllables.has(x)));
  if (!found.every(Boolean)) return false;
  return playSequence(found.map((k) => `syllabs/cmn-${k}.mp3`));
}

/** Stop a recording that is playing. */
export function stopAudio() {
  current?.pause();
}
