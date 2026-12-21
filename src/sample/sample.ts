// Built-in sample chapter (original text written for Tiên Văn) with hand-authored
// segmentation, pinyin, Vietnamese glosses and sentence analyses. Works without an API key.
import type { AnalysisResult } from '../../shared/api';
import { locateParts } from '../../shared/text';

/** [text, pinyin, Vietnamese meaning, role in this sentence]. Punctuation is [text]. */
type T = [string] | [string, string, string, string];

interface SampleSentence {
  tokens: T[];
  translation: string;
  phrases: { parts: string[]; pinyin: string; label: string; gloss: string }[];
  notes: { title: string; body: string }[];
}

const P1: SampleSentence[] = [
  {
    tokens: [
      ['林风', 'Lín Fēng', 'Lâm Phong (tên nhân vật chính)', 'Chủ ngữ: người được giới thiệu trong câu.'],
      ['是', 'shì', 'là', 'Động từ “là”, nối chủ ngữ với phần giới thiệu.'],
      ['青云宗', 'Qīngyún Zōng', 'Thanh Vân Tông (tên một tông môn)', 'Định ngữ: cho biết Lâm Phong thuộc tông môn nào.'],
      ['的', 'de', 'của (trợ từ)', 'Trợ từ nối phần bổ nghĩa phía trước với danh từ phía sau.'],
      ['外门', 'wàimén', 'ngoại môn (vòng ngoài của tông môn)', 'Bổ nghĩa cho 弟子: loại đệ tử nào.'],
      ['弟子', 'dìzǐ', 'đệ tử, môn đồ', 'Danh từ trung tâm của phần sau 是.'],
      ['。'],
    ],
    translation: 'Lâm Phong là đệ tử ngoại môn của Thanh Vân Tông.',
    phrases: [
      { parts: ['林风'], pinyin: 'Lín Fēng', label: 'chủ ngữ', gloss: 'Lâm Phong' },
      { parts: ['是'], pinyin: 'shì', label: 'động từ', gloss: 'là' },
      { parts: ['青云宗的外门弟子'], pinyin: 'Qīngyún Zōng de wàimén dìzǐ', label: 'tân ngữ', gloss: 'đệ tử ngoại môn của Thanh Vân Tông' },
    ],
    notes: [
      { title: 'A 是 B = A là B', body: '是 nối hai danh từ giống chữ “là” trong tiếng Việt: 林风是弟子 = Lâm Phong là đệ tử.' },
      {
        title: 'Phần bổ nghĩa đứng trước 的',
        body: 'Tiếng Trung đặt phần bổ nghĩa TRƯỚC danh từ: 青云宗的外门弟子 đọc ngược lại thành “đệ tử ngoại môn của Thanh Vân Tông”.',
      },
    ],
  },
  {
    tokens: [
      ['他', 'tā', 'anh ấy, hắn', 'Chủ ngữ: chỉ Lâm Phong ở câu trước.'],
      ['在', 'zài', 'ở, tại', 'Giới từ chỉ nơi chốn, mở đầu cụm 在…里.'],
      ['山洞', 'shāndòng', 'hang núi, sơn động', 'Danh từ chỉ nơi chốn.'],
      ['里', 'lǐ', 'trong, bên trong', 'Từ chỉ phương vị đặt sau danh từ: 山洞里 = trong hang.'],
      ['修炼', 'xiūliàn', 'tu luyện', 'Động từ chính của câu.'],
      ['。'],
    ],
    translation: 'Anh ấy tu luyện trong hang núi.',
    phrases: [
      { parts: ['他'], pinyin: 'tā', label: 'chủ ngữ', gloss: 'anh ấy' },
      { parts: ['在山洞里'], pinyin: 'zài shāndòng lǐ', label: 'nơi chốn', gloss: 'ở trong hang núi' },
      { parts: ['修炼'], pinyin: 'xiūliàn', label: 'động từ', gloss: 'tu luyện' },
    ],
    notes: [
      {
        title: 'Nơi chốn đứng trước động từ',
        body: 'Tiếng Trung nói “anh ấy ở trong hang tu luyện” (他在山洞里修炼). Khi dịch sang tiếng Việt, ta thường đưa nơi chốn ra sau: “tu luyện trong hang núi”.',
      },
      { title: 'Khung 在 + nơi + 里', body: '里 (trong) và 上 (trên) đứng SAU danh từ: 山洞里 = trong hang, 玉台上 = trên đài ngọc.' },
    ],
  },
];

const P2: SampleSentence[] = [
  {
    tokens: [
      ['三年', 'sān nián', 'ba năm', 'Khoảng thời gian.'],
      ['来', 'lái', '(tới nay)', 'Đặt sau khoảng thời gian: 三年来 = ba năm nay.'],
      ['，'],
      ['他', 'tā', 'anh ấy', 'Chủ ngữ chung cho cả hai hành động phía sau.'],
      ['每天', 'měitiān', 'mỗi ngày', 'Trạng ngữ thời gian.'],
      ['都', 'dōu', 'đều', 'Đi với 每天 để nhấn mạnh: ngày nào cũng vậy.'],
      ['打坐', 'dǎzuò', 'ngồi thiền, đả tọa', 'Động từ thứ nhất.'],
      ['，'],
      ['吸收', 'xīshōu', 'hấp thu', 'Động từ thứ hai; chủ ngữ vẫn là 他.'],
      ['天地', 'tiāndì', 'trời đất', 'Bổ nghĩa cho 灵气: linh khí của trời đất.'],
      ['灵气', 'língqì', 'linh khí', 'Tân ngữ của 吸收.'],
      ['。'],
    ],
    translation: 'Ba năm nay, ngày nào anh ấy cũng ngồi thiền, hấp thu linh khí của trời đất.',
    phrases: [
      { parts: ['三年来'], pinyin: 'sān nián lái', label: 'thời gian', gloss: 'ba năm nay' },
      { parts: ['他'], pinyin: 'tā', label: 'chủ ngữ', gloss: 'anh ấy' },
      { parts: ['每天都'], pinyin: 'měitiān dōu', label: 'thời gian', gloss: 'ngày nào cũng' },
      { parts: ['打坐'], pinyin: 'dǎzuò', label: 'động từ', gloss: 'ngồi thiền' },
      { parts: ['吸收'], pinyin: 'xīshōu', label: 'động từ', gloss: 'hấp thu' },
      { parts: ['天地灵气'], pinyin: 'tiāndì língqì', label: 'tân ngữ', gloss: 'linh khí của trời đất' },
    ],
    notes: [
      { title: '每天都… = ngày nào cũng…', body: '都 thường đi với 每 (mỗi) để nhấn mạnh không trừ ngày nào.' },
      { title: 'Chủ ngữ ẩn', body: 'Vế 吸收天地灵气 không nhắc lại 他. Người đọc tự hiểu người hấp thu linh khí vẫn là anh ấy.' },
    ],
  },
];

const P3: SampleSentence[] = [
  {
    tokens: [
      ['天', 'tiān', 'trời', 'Chủ ngữ của vế đầu.'],
      ['还', 'hái', 'còn, vẫn', 'Đi với 没: “còn chưa”.'],
      ['没', 'méi', 'chưa', 'Phủ định: việc trời sáng chưa xảy ra.'],
      ['亮', 'liàng', 'sáng', 'Vị ngữ của vế đầu: trời sáng.'],
      ['，'],
      ['他', 'tā', 'anh ấy', 'Chủ ngữ của vế sau.'],
      ['就', 'jiù', 'đã (sớm)', 'Ứng với 还没: việc sau xảy ra sớm hơn mong đợi.'],
      ['出发', 'chūfā', 'xuất phát, lên đường', 'Động từ chính của vế sau.'],
      ['了', 'le', 'rồi (đã xong)', 'Trợ từ: hành động đã xảy ra.'],
      ['。'],
    ],
    translation: 'Trời còn chưa sáng thì anh ấy đã lên đường.',
    phrases: [
      { parts: ['天'], pinyin: 'tiān', label: 'chủ ngữ', gloss: 'trời' },
      { parts: ['还没亮'], pinyin: 'hái méi liàng', label: 'thời gian', gloss: 'còn chưa sáng' },
      { parts: ['还没', '就'], pinyin: 'hái méi … jiù', label: 'liên từ', gloss: 'còn chưa … thì đã …' },
      { parts: ['他'], pinyin: 'tā', label: 'chủ ngữ', gloss: 'anh ấy' },
      { parts: ['出发了'], pinyin: 'chūfā le', label: 'động từ', gloss: 'đã lên đường' },
    ],
    notes: [
      {
        title: '还没 A，就 B: A còn chưa xảy ra thì B đã xảy ra',
        body: '还没亮 (trời còn chưa sáng) là mốc thời gian. 就 nối sang việc thứ hai và cho biết nó đến sớm hơn ta nghĩ: anh ấy đi từ lúc trời còn tối.',
      },
      { title: '了 sau động từ', body: '出发了 = đã lên đường. 了 cho biết hành động đã xảy ra, giống “đã… rồi”.' },
    ],
  },
  {
    tokens: [
      ['山路', 'shānlù', 'đường núi', 'Chủ ngữ.'],
      ['很', 'hěn', 'rất', 'Phó từ đứng trước tính từ.'],
      ['窄', 'zhǎi', 'hẹp', 'Tính từ làm vị ngữ.'],
      ['，'],
      ['雾', 'wù', 'sương mù', 'Chủ ngữ của vế sau.'],
      ['也', 'yě', 'cũng', 'Phó từ: thêm một ý giống ý trước.'],
      ['很', 'hěn', 'rất', 'Phó từ đứng trước tính từ.'],
      ['浓', 'nóng', 'dày, đặc', 'Tính từ làm vị ngữ.'],
      ['。'],
    ],
    translation: 'Đường núi rất hẹp, sương mù cũng rất dày.',
    phrases: [
      { parts: ['山路'], pinyin: 'shānlù', label: 'chủ ngữ', gloss: 'đường núi' },
      { parts: ['很窄'], pinyin: 'hěn zhǎi', label: 'vị ngữ', gloss: 'rất hẹp' },
      { parts: ['雾'], pinyin: 'wù', label: 'chủ ngữ', gloss: 'sương mù' },
      { parts: ['也很浓'], pinyin: 'yě hěn nóng', label: 'vị ngữ', gloss: 'cũng rất dày' },
    ],
    notes: [
      {
        title: 'Tính từ làm vị ngữ, không cần 是',
        body: 'Nói 山路很窄, không nói 山路是窄. 很 ở đây giúp câu tự nhiên, nghĩa “rất” khá nhẹ.',
      },
    ],
  },
];

const P4: SampleSentence[] = [
  {
    tokens: [
      ['他', 'tā', 'anh ấy', 'Chủ ngữ.'],
      ['走到', 'zǒudào', 'đi tới', 'Động từ 走 + bổ ngữ kết quả 到: đi và tới nơi.'],
      ['后山', 'hòushān', 'hậu sơn, núi phía sau', 'Nơi đến, tân ngữ của 走到.'],
      ['。'],
    ],
    translation: 'Anh ấy đi tới hậu sơn.',
    phrases: [
      { parts: ['他'], pinyin: 'tā', label: 'chủ ngữ', gloss: 'anh ấy' },
      { parts: ['走到'], pinyin: 'zǒudào', label: 'động từ', gloss: 'đi tới' },
      { parts: ['后山'], pinyin: 'hòushān', label: 'nơi chốn', gloss: 'hậu sơn' },
    ],
    notes: [{ title: 'Bổ ngữ kết quả 到', body: '走 là “đi”, 走到 là “đi tới (nơi)”. 到 đứng sau động từ để nói kết quả: đã tới được đích.' }],
  },
  {
    tokens: [
      ['他', 'tā', 'anh ấy', 'Chủ ngữ: người thực hiện hành động.'],
      ['把', 'bǎ', '(đem, lấy)', 'Đưa vật bị tác động (灵石) lên trước động từ.'],
      ['灵石', 'língshí', 'linh thạch (đá chứa linh khí)', 'Vật bị di chuyển, đứng sau 把.'],
      ['放在', 'fàngzài', 'đặt ở, đặt lên', 'Động từ 放 + 在: cho biết vật được đặt ở đâu.'],
      ['玉台', 'yùtái', 'đài ngọc', 'Nơi vật được đặt.'],
      ['上', 'shàng', 'trên', 'Phương vị: 玉台上 = trên đài ngọc.'],
      ['。'],
    ],
    translation: 'Anh ấy đặt linh thạch lên đài ngọc.',
    phrases: [
      { parts: ['他'], pinyin: 'tā', label: 'chủ ngữ', gloss: 'anh ấy' },
      { parts: ['把灵石'], pinyin: 'bǎ língshí', label: 'tân ngữ (với 把)', gloss: 'đem linh thạch' },
      { parts: ['放在'], pinyin: 'fàngzài', label: 'động từ', gloss: 'đặt ở' },
      { parts: ['玉台上'], pinyin: 'yùtái shàng', label: 'nơi chốn', gloss: 'trên đài ngọc' },
    ],
    notes: [
      {
        title: 'Câu chữ 把: ai + 把 + vật + làm gì + kết quả',
        body: '把 kéo vật bị tác động (灵石, linh thạch) lên trước động từ để nói rõ vật đó được xử lý ra sao. Ở đây: linh thạch bị di chuyển và kết quả là nằm trên đài ngọc.',
      },
      { title: '放在 + nơi + 上', body: '在玉台上 cho biết vị trí cuối cùng của linh thạch: “lên trên đài ngọc”. Sau 放 thường cần nơi chốn như vậy.' },
    ],
  },
  {
    tokens: [
      ['灵石', 'língshí', 'linh thạch', 'Chủ ngữ.'],
      ['发出', 'fāchū', 'phát ra', 'Động từ 发 + bổ ngữ xu hướng 出 (ra ngoài).'],
      ['淡淡', 'dàndàn', 'nhàn nhạt', 'Tính từ lặp lại để làm nghĩa nhẹ đi.'],
      ['的', 'de', '(trợ từ)', 'Nối 淡淡 với danh từ 蓝光.'],
      ['蓝光', 'lánguāng', 'ánh sáng xanh lam', 'Tân ngữ của 发出.'],
      ['。'],
    ],
    translation: 'Linh thạch phát ra ánh sáng xanh lam nhàn nhạt.',
    phrases: [
      { parts: ['灵石'], pinyin: 'língshí', label: 'chủ ngữ', gloss: 'linh thạch' },
      { parts: ['发出'], pinyin: 'fāchū', label: 'động từ', gloss: 'phát ra' },
      { parts: ['淡淡的蓝光'], pinyin: 'dàndàn de lánguāng', label: 'tân ngữ', gloss: 'ánh sáng xanh lam nhàn nhạt' },
    ],
    notes: [{ title: 'Tính từ lặp: 淡淡', body: '淡 là nhạt; lặp thành 淡淡 làm nghĩa mềm hơn, giống “nhàn nhạt”. Cụm này đứng trước 的 để bổ nghĩa cho 蓝光.' }],
  },
];

const P5: SampleSentence[] = [
  {
    tokens: [
      ['师父', 'shīfu', 'sư phụ', 'Chủ ngữ: người đã nói.'],
      ['说过', 'shuōguo', 'đã từng nói', 'Động từ 说 + 过: việc đã xảy ra trước đây.'],
      ['：'],
      ['“'],
      ['只要', 'zhǐyào', 'chỉ cần', 'Liên từ mở đầu điều kiện.'],
      ['坚持', 'jiānchí', 'kiên trì', 'Động từ trong vế điều kiện.'],
      ['修炼', 'xiūliàn', 'tu luyện', 'Tân ngữ của 坚持: kiên trì việc gì.'],
      ['，'],
      ['你', 'nǐ', 'con, ngươi', 'Chủ ngữ của vế kết quả.'],
      ['一定', 'yīdìng', 'nhất định', 'Phó từ khẳng định chắc chắn.'],
      ['能', 'néng', 'có thể', 'Động từ năng nguyện: có khả năng làm được.'],
      ['筑基', 'zhùjī', 'Trúc Cơ (cảnh giới tu luyện)', 'Động từ: đạt tới cảnh giới Trúc Cơ.'],
      ['。'],
      ['”'],
    ],
    translation: 'Sư phụ từng nói: “Chỉ cần kiên trì tu luyện, con nhất định có thể Trúc Cơ.”',
    phrases: [
      { parts: ['师父'], pinyin: 'shīfu', label: 'chủ ngữ', gloss: 'sư phụ' },
      { parts: ['说过'], pinyin: 'shuōguo', label: 'động từ', gloss: 'đã từng nói' },
      { parts: ['只要坚持修炼'], pinyin: 'zhǐyào jiānchí xiūliàn', label: 'điều kiện', gloss: 'chỉ cần kiên trì tu luyện' },
      { parts: ['你'], pinyin: 'nǐ', label: 'chủ ngữ', gloss: 'con' },
      { parts: ['一定能筑基'], pinyin: 'yīdìng néng zhùjī', label: 'kết quả', gloss: 'nhất định có thể Trúc Cơ' },
    ],
    notes: [
      { title: '只要 A，(就/一定) B = chỉ cần A thì B', body: 'Vế có 只要 nêu điều kiện đủ; vế sau nói kết quả chắc chắn xảy ra.' },
      { title: '过 sau động từ', body: '说过 = đã từng nói. 过 nói về một trải nghiệm trong quá khứ, khác với 了 (vừa hoàn thành).' },
    ],
  },
];

const P6: SampleSentence[] = [
  {
    tokens: [
      ['林风', 'Lín Fēng', 'Lâm Phong', 'Chủ ngữ.'],
      ['闭上', 'bìshang', 'nhắm lại', 'Động từ 闭 + bổ ngữ 上: khép lại.'],
      ['眼睛', 'yǎnjing', 'mắt', 'Tân ngữ của 闭上.'],
      ['，'],
      ['心里', 'xīnli', 'trong lòng', 'Nơi chốn của hành động nghĩ.'],
      ['想', 'xiǎng', 'nghĩ', 'Động từ; chủ ngữ vẫn là 林风 (bị lược).'],
      ['：'],
      ['“'],
      ['总有一天', 'zǒng yǒu yī tiān', 'rồi sẽ có một ngày', 'Cụm cố định chỉ một thời điểm trong tương lai.'],
      ['，'],
      ['我', 'wǒ', 'ta, tôi', 'Chủ ngữ trong lời nghĩ.'],
      ['要', 'yào', 'muốn, sẽ phải', 'Động từ năng nguyện: thể hiện quyết tâm.'],
      ['结成', 'jiéchéng', 'kết thành', 'Động từ 结 + bổ ngữ kết quả 成.'],
      ['金丹', 'jīndān', 'Kim Đan (cảnh giới sau Trúc Cơ)', 'Tân ngữ: thứ muốn kết thành.'],
      ['。'],
      ['”'],
    ],
    translation: 'Lâm Phong nhắm mắt lại, trong lòng nghĩ: “Rồi sẽ có một ngày, ta phải kết thành Kim Đan.”',
    phrases: [
      { parts: ['林风'], pinyin: 'Lín Fēng', label: 'chủ ngữ', gloss: 'Lâm Phong' },
      { parts: ['闭上眼睛'], pinyin: 'bìshang yǎnjing', label: 'động từ + tân ngữ', gloss: 'nhắm mắt lại' },
      { parts: ['心里'], pinyin: 'xīnli', label: 'nơi chốn', gloss: 'trong lòng' },
      { parts: ['想'], pinyin: 'xiǎng', label: 'động từ', gloss: 'nghĩ' },
      { parts: ['总有一天'], pinyin: 'zǒng yǒu yī tiān', label: 'thời gian', gloss: 'rồi sẽ có một ngày' },
      { parts: ['我要结成金丹'], pinyin: 'wǒ yào jiéchéng jīndān', label: 'nội dung suy nghĩ', gloss: 'ta phải kết thành Kim Đan' },
    ],
    notes: [
      { title: 'Chủ ngữ ẩn', body: '心里想 không nhắc lại 林风: hai hành động nhắm mắt và nghĩ cùng một người làm.' },
      { title: 'Bổ ngữ kết quả 成', body: '结成金丹 = kết lại và trở thành Kim Đan. 成 cho biết kết quả “thành”.' },
    ],
  },
];

const PARAGRAPHS: SampleSentence[][] = [P1, P2, P3, P4, P5, P6];

export const SAMPLE_BOOK_ID = 'sample-thanh-van';
export const SAMPLE_TITLE = 'Thanh Vân tu tiên (truyện mẫu)';
export const SAMPLE_CHAPTER_TITLE = '第一章 山洞修炼';

export const SAMPLE_GLOSSARY = [
  { term: '林风', vi: 'Lâm Phong', kind: 'name', note: 'Nhân vật chính, đệ tử ngoại môn.' },
  { term: '青云宗', vi: 'Thanh Vân Tông', kind: 'sect', note: 'Tông môn của Lâm Phong.' },
  { term: '后山', vi: 'hậu sơn', kind: 'place', note: 'Núi phía sau tông môn.' },
  { term: '筑基', vi: 'Trúc Cơ', kind: 'rank', note: 'Cảnh giới đặt nền móng tu luyện.' },
  { term: '金丹', vi: 'Kim Đan', kind: 'rank', note: 'Cảnh giới sau Trúc Cơ.' },
] as const;

export interface SampleTokenInfo {
  start: number;
  end: number;
  text: string;
  pinyin: string;
  vi: string;
  role: string;
}

export interface SampleParagraph {
  text: string;
  tokens: SampleTokenInfo[];
  sentences: { start: number; end: number; text: string; analysis: AnalysisResult }[];
}

function build(): SampleParagraph[] {
  return PARAGRAPHS.map((sentences) => {
    let text = '';
    const tokens: SampleTokenInfo[] = [];
    const outSentences: SampleParagraph['sentences'] = [];
    for (const s of sentences) {
      const sStart = text.length;
      const segments: NonNullable<AnalysisResult['segments']> = [];
      for (const t of s.tokens) {
        const start = text.length;
        text += t[0];
        const info = { start, end: text.length, text: t[0], pinyin: t[1] ?? '', vi: t[2] ?? '', role: t[3] ?? '' };
        tokens.push(info);
        segments.push({ text: t[0], pinyin: info.pinyin, start: start - sStart, end: text.length - sStart });
      }
      const sentence = text.slice(sStart);
      let cursor = 0;
      const phrases = s.phrases.map((p) => {
        const ranges = locateParts(sentence, p.parts, cursor);
        if (!ranges) throw new Error(`Sample phrase not found: ${p.parts.join('…')}`);
        cursor = ranges[0][0];
        return { text: p.parts.join('…'), ranges, pinyin: p.pinyin, labelVi: p.label, glossVi: p.gloss };
      });
      outSentences.push({
        start: sStart,
        end: text.length,
        text: sentence,
        analysis: {
          sentence,
          translationVi: s.translation,
          segments,
          phrases,
          notes: s.notes.map((n) => ({ titleVi: n.title, bodyVi: n.body })),
        },
      });
    }
    return { text, tokens, sentences: outSentences };
  });
}

export const SAMPLE_PARAGRAPHS: SampleParagraph[] = build();

export function sampleAnalysisFor(sentence: string): AnalysisResult | null {
  for (const p of SAMPLE_PARAGRAPHS) for (const s of p.sentences) if (s.text === sentence.trim()) return s.analysis;
  return null;
}
