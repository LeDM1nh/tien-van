// Example sentences in the lessons. No real-speaker recordings of them can be reused (see
// scripts/build-sentence-audio.py), so each one is pre-generated with Kokoro v1.1-zh, a speech model
// built for Mandarin (Apache 2.0), and shipped with the app. That keeps every learner on the same clear,
// checked voice instead of whatever voice the device happens to have. The browser's voice is used only
// for a sentence that has no clip.
import { playUrl, stopAudio } from './humanAudio';
import { speakMandarin, stopSpeaking, type SpeechStatus } from './speech';
import { sentenceKey } from './ttsKey';

export const SENTENCE_VOICE_CREDIT = 'Câu ví dụ: giọng AI chuyên tiếng Trung Kokoro v1.1-zh (Apache 2.0)';

let indexPromise: Promise<Set<string>> | null = null;
function loadSentenceIndex(): Promise<Set<string>> {
  indexPromise ??= fetch(new URL('data/audio/sentences/index.txt', document.baseURI).href)
    .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
    .then((t) => new Set(t.split('\n').filter(Boolean)))
    .catch(() => {
      indexPromise = null;
      return new Set<string>();
    });
  return indexPromise;
}

export type SentenceSpeech = SpeechStatus & { voice?: 'model' | 'browser' };

/** Say a lesson sentence: its bundled clip when there is one, otherwise the browser's voice. */
export async function speakSentence(text: string): Promise<SentenceSpeech> {
  stopSpeaking();
  stopAudio();
  const key = sentenceKey(text);
  if ((await loadSentenceIndex()).has(key)) {
    if (await playUrl(new URL(`data/audio/sentences/${key}.mp3`, document.baseURI).href)) return { ok: true, voice: 'model' };
  }
  const r = await speakMandarin(text, false);
  return r.ok ? { ok: true, voice: 'browser' } : r;
}
