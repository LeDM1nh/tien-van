// Offline meaning for a term, in priority order. Each result says where it came from so the UI
// can label it clearly and never confuse it with a contextual Claude explanation.
import type { GlossaryEntry, VocabEntry } from './db';
import { OFFLINE_DICT } from './dict';

export type GlossSource = 'sample' | 'glossary' | 'vocab' | 'offline' | 'name' | 'hanviet';

export interface OfflineGloss {
  vi: string;
  role?: string;
  pinyin?: string;
  source: GlossSource;
}

export const SOURCE_LABEL: Record<GlossSource | 'claude' | 'cvdict', string> = {
  sample: 'Soạn sẵn',
  glossary: 'Thuật ngữ của bạn',
  vocab: 'Sổ từ',
  offline: 'Từ điển Tiên Văn',
  cvdict: 'Từ điển CVDICT',
  name: 'Tên riêng (tự nhận biết)',
  hanviet: 'Âm Hán Việt (đoán)',
  claude: 'AI · theo ngữ cảnh',
};

export const KIND_LABEL: Record<GlossaryEntry['kind'], string> = {
  name: 'Tên người',
  sect: 'Tông môn',
  place: 'Địa danh',
  rank: 'Cảnh giới',
  other: 'Khác',
};

export function offlineGloss(
  term: string,
  opts: {
    sample?: { vi: string; role: string; pinyin: string } | null;
    glossary?: Map<string, GlossaryEntry>;
    vocab?: Map<string, VocabEntry>;
  },
): OfflineGloss | null {
  const g = opts.glossary?.get(term);
  if (opts.sample) {
    // A user's preferred rendering always wins over the authored default for names and ranks.
    return { vi: g ? `${g.vi}${g.note ? ` — ${g.note}` : ''}` : opts.sample.vi, role: opts.sample.role, pinyin: opts.sample.pinyin, source: g ? 'glossary' : 'sample' };
  }
  if (g) return { vi: `${g.vi}${g.note ? ` — ${g.note}` : ''}`, role: KIND_LABEL[g.kind], source: 'glossary' };
  const v = opts.vocab?.get(term);
  if (v && v.meanings.length) return { vi: v.meanings.map((m) => m.vi).join('; '), pinyin: v.pinyin, source: 'vocab' };
  const d = OFFLINE_DICT.get(term);
  if (d) return { vi: d.vi, pinyin: d.pinyin, source: 'offline' };
  return null;
}
