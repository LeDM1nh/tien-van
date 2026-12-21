// Estimate how hard a text is from the HSK 3.0 word list: the share of running words covered by
// HSK 1, 1–2, … 1–9, and the lowest level whose words cover at least 85% of the text. Words that are
// not on the list count at the highest HSK level of their characters (so 小明 counts like 小 and 明);
// anything else counts as beyond HSK. Used for the library shelves and uploaded books.
import type { HskTable } from './hsk';

/** Share of running words a learner should know at the label's level. */
export const COVERAGE_TARGET = 0.85;

export interface Difficulty {
  /** 1–6 = HSK 1–6, 7 = HSK 7–9, 8 = beyond HSK (classical or very literary text). */
  level: number;
  /** Cumulative coverage in percent for HSK 1, 1–2, … 1–6, 1–9. */
  coverage: number[];
  words: number;
}

const segmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter('zh', { granularity: 'word' }) : null;

export function textDifficulty(paragraphs: string[], hsk: Pick<HskTable, 'get'>, maxChars = 60_000): Difficulty {
  const counts = new Array(9).fill(0) as number[];
  let words = 0;
  let used = 0;
  for (const p of paragraphs) {
    if (used > maxChars) break;
    used += p.length;
    const pieces = segmenter ? Array.from(segmenter.segment(p), (s) => s.segment) : [...p];
    for (const w of pieces) {
      if (!/\p{Script=Han}/u.test(w)) continue;
      words++;
      const lv = hsk.get(w) ?? Math.max(...[...w].filter((c) => /\p{Script=Han}/u.test(c)).map((c) => hsk.get(c) ?? 8));
      counts[lv]++;
    }
  }
  const coverage: number[] = [];
  let sum = 0;
  for (let lv = 1; lv <= 7; lv++) {
    sum += counts[lv];
    coverage.push(words ? Math.round((sum / words) * 1000) / 10 : 0);
  }
  const i = coverage.findIndex((c) => c >= COVERAGE_TARGET * 100);
  return { level: i < 0 ? 8 : i + 1, coverage, words };
}

export function difficultyLabel(level: number): string {
  if (level <= 6) return `HSK ${level}`;
  return level === 7 ? 'HSK 7–9' : 'Trên HSK 9';
}

/** Shelves of the library, easiest first. */
export const LEVEL_BANDS: { id: string; titleVi: string; noteVi: string; levels: number[] }[] = [
  { id: 'beginner', titleVi: 'Mới bắt đầu · HSK 1–2', noteVi: 'Câu ngắn, từ cơ bản. Đọc được sau vài tháng học.', levels: [1, 2] },
  { id: 'elementary', titleVi: 'Sơ cấp · HSK 3–4', noteVi: 'Câu ngắn, ít từ khó: tiêu đề tin tức và văn bản ngắn.', levels: [3, 4] },
  { id: 'intermediate', titleVi: 'Trung cấp · HSK 5–6', noteVi: 'Tin tức và văn hiện đại thật, cần tra từ khá thường xuyên.', levels: [5, 6] },
  { id: 'advanced', titleVi: 'Cao cấp · HSK 7–9', noteVi: 'Văn học hiện đại kinh điển (đầu thế kỷ 20), nhiều từ văn viết.', levels: [7] },
  { id: 'classical', titleVi: 'Văn cổ · trên HSK', noteVi: 'Bạch thoại thời Minh–Thanh pha văn ngôn. Rất khó, kể cả với người bản ngữ.', levels: [8] },
];
