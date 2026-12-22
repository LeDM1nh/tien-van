// Mandarin playback with the browser's speech synthesis.
export type SpeechStatus = { ok: true } | { ok: false; messageVi: string };

function voices(): SpeechSynthesisVoice[] {
  return typeof speechSynthesis === 'undefined' ? [] : speechSynthesis.getVoices();
}

/** Voices load asynchronously in some browsers; wait briefly for them. */
export function waitForVoices(timeoutMs = 1500): Promise<SpeechSynthesisVoice[]> {
  if (typeof speechSynthesis === 'undefined') return Promise.resolve([]);
  const now = voices();
  if (now.length) return Promise.resolve(now);
  return new Promise((resolve) => {
    const done = () => resolve(voices());
    speechSynthesis.addEventListener('voiceschanged', done, { once: true });
    setTimeout(done, timeoutMs);
  });
}

/**
 * Higher is better. Among a device's Mandarin voices, the neural ones (Edge/Windows "Natural",
 * Google's online voice, Apple's Enhanced/Premium/Siri voices) sound far closer to a person than the
 * older built-in ones, so prefer them.
 */
export function voiceQuality(v: SpeechSynthesisVoice): number {
  const name = v.name.toLowerCase();
  if (/natural|neural/.test(name)) return 3;
  if (/premium|enhanced|siri/.test(name)) return 2;
  if (/google/.test(name) || v.localService === false) return 1;
  return 0;
}

export function pickMandarinVoice(list: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const norm = (l: string) => l.toLowerCase().replace('_', '-');
  const tiers = [
    (v: SpeechSynthesisVoice) => /^zh-cn|^cmn/.test(norm(v.lang)),
    (v: SpeechSynthesisVoice) => /^zh-(hans|sg)/.test(norm(v.lang)),
    (v: SpeechSynthesisVoice) => /^zh-tw/.test(norm(v.lang)),
    (v: SpeechSynthesisVoice) => norm(v.lang).startsWith('zh') && !/hk|yue/.test(norm(v.lang)),
  ];
  for (const inTier of tiers) {
    const found = list.filter(inTier);
    // Stable: equal quality keeps the browser's order (its default voice usually comes first).
    if (found.length) return found.reduce((best, v) => (voiceQuality(v) > voiceQuality(best) ? v : best));
  }
  return null;
}

export async function speakMandarin(text: string, slow: boolean): Promise<SpeechStatus> {
  if (typeof speechSynthesis === 'undefined' || typeof SpeechSynthesisUtterance === 'undefined') {
    return { ok: false, messageVi: 'Trình duyệt này không hỗ trợ đọc thành tiếng.' };
  }
  const voice = pickMandarinVoice(await waitForVoices());
  if (!voice) {
    return {
      ok: false,
      messageVi:
        'Thiết bị chưa có giọng đọc tiếng Trung (Mandarin). Hãy cài giọng “Chinese (Mainland)” trong phần cài đặt Ngôn ngữ/Giọng nói của hệ điều hành rồi tải lại trang.',
    };
  }
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.voice = voice;
  u.lang = voice.lang;
  u.rate = slow ? 0.6 : 0.95;
  return new Promise((resolve) => {
    u.onend = () => resolve({ ok: true });
    u.onerror = (e) =>
      resolve(e.error === 'interrupted' || e.error === 'canceled' ? { ok: true } : { ok: false, messageVi: 'Không phát được âm thanh. Hãy thử lại.' });
    speechSynthesis.speak(u);
  });
}

export function stopSpeaking() {
  if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
}
