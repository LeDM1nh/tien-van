// Test-only provider for end-to-end checks (TIEN_VAN_FAKE_PROVIDER=1). It never calls the network.
// Special inputs simulate failures:
//   a sentence containing 超时 hangs until the request times out,
//   a sentence containing 乱码 returns data that does not match the text.
import type { AnalysisOutput, LookupOutput, Provider } from './provider.js';

const delay = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal.addEventListener('abort', () => {
      clearTimeout(t);
      reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
    });
  });

export function createFakeProvider(): Provider {
  return {
    async lookup(req, signal): Promise<LookupOutput> {
      if (req.sentence.includes('超时')) {
        await delay(10 * 60_000, signal);
      }
      await delay(150, signal);
      if (req.sentence.includes('乱码')) return { unit: '不存在的词', pinyin: 'xxx', meaning_vi: '', role_vi: '' };
      const unit = req.sentence.slice(req.start, req.end);
      return {
        unit,
        pinyin: '',
        meaning_vi: `[giả lập] nghĩa của ${unit}`,
        role_vi: '[giả lập] vai trò trong câu',
      };
    },
    async analyze(req, signal): Promise<AnalysisOutput> {
      if (req.sentence.includes('超时')) await delay(10 * 60_000, signal);
      await delay(150, signal);
      if (req.sentence.includes('乱码')) {
        return {
          translation_vi: 'x',
          segments: [{ text: 'khác', pinyin: '' }],
          phrases: [{ parts: ['không có'], pinyin: '', label_vi: 'x', gloss_vi: 'x' }],
          notes: [],
        };
      }
      const chars = [...req.sentence];
      return {
        translation_vi: `[giả lập] Bản dịch của: ${req.sentence}`,
        segments: chars.map((c) => ({ text: c, pinyin: '' })),
        phrases: [{ parts: [chars.slice(0, 2).join('')], pinyin: '', label_vi: 'cụm đầu', gloss_vi: '[giả lập]' }],
        notes: [{ title_vi: 'Ghi chú giả lập', body_vi: 'Đây là phản hồi giả lập dùng cho kiểm thử.' }],
      };
    },
  };
}
