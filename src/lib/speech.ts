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

export function pickMandarinVoice(list: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const norm = (l: string) => l.toLowerCase().replace('_', '-');
  return (
    list.find((v) => /^zh-cn|^cmn/.test(norm(v.lang))) ??
    list.find((v) => /^zh-(hans|sg)/.test(norm(v.lang))) ??
    list.find((v) => /^zh-tw/.test(norm(v.lang))) ??
    list.find((v) => norm(v.lang).startsWith('zh') && !/hk|yue/.test(norm(v.lang))) ??
    null
  );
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
