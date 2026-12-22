// File name of a pre-generated sentence clip: FNV-1a (32-bit) of the sentence's UTF-8 bytes, as hex.
// Shared by the app and scripts/list-sentence-audio.ts so both agree on where a sentence's clip lives.
export function sentenceKey(text: string): string {
  let h = 0x811c9dc5;
  for (const b of new TextEncoder().encode(text.trim())) {
    h ^= b;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}
