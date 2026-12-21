// Shared types for the word lists of the Nhập môn tab (everyday words, sentence-building words).
// Hán Việt readings and HSK levels are looked up at runtime.

export interface WordEntry {
  zh: string;
  /** Pinyin with tone marks, one syllable per Han character, separated by spaces. */
  py: string;
  vi: string;
  /** An example sentence using the word. */
  example?: { zh: string; vi: string };
  /** What the word does in a sentence (for sentence-building words). */
  roleVi?: string;
}

export interface WordGroup {
  id: string;
  titleVi: string;
  noteVi: string;
  /** Hide the Hán Việt line (set phrases, where a reading per character says nothing useful). */
  noHanViet?: boolean;
  words: WordEntry[];
}
