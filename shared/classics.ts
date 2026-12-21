// The built-in classic-novel library. Texts live in public/data/classics/<id>.json.gz (built by
// scripts/build-classics.ts) and are only downloaded into the browser when the reader opens one.

export interface ClassicMeta {
  id: string;
  /** classic = Ming–Qing novel, modern = early 20th-century public-domain literature. */
  kind?: 'classic' | 'modern';
  titleZh: string;
  titleVi: string;
  authorZh: string;
  authorVi: string;
  blurbVi: string;
  chapterCount: number;
  /** Estimated difficulty (see src/lib/difficulty.ts): 1–6 = HSK 1–6, 7 = HSK 7–9, 8 = beyond HSK. */
  level: number;
  /** Year of first publication (public-domain check for modern works). */
  year?: number;
  gutenbergId?: number;
  /** GITenberg mirror on GitHub and the commit the text was built from. */
  sourceRepo?: string;
  sourceCommit?: string;
}

export const CLASSICS: (ClassicMeta & { gutenbergId: number; sourceRepo: string; sourceCommit: string })[] = [
  {
    id: 'xiyouji',
    titleZh: '西游记',
    titleVi: 'Tây Du Ký',
    authorZh: '吴承恩',
    authorVi: 'Ngô Thừa Ân',
    blurbVi: 'Tôn Ngộ Không theo Đường Tăng sang Tây Thiên thỉnh kinh: tiên, yêu, phép thuật và tu luyện. Gần với truyện tiên hiệp nhất.',
    chapterCount: 100,
    level: 8,
    kind: 'classic',
    gutenbergId: 23962,
    sourceRepo: 'https://github.com/GITenberg/---_23962',
    sourceCommit: '6a0cca862cda18eefa8a3264372893308432e926',
  },
  {
    id: 'sanguo',
    titleZh: '三国演义',
    titleVi: 'Tam Quốc Diễn Nghĩa',
    authorZh: '罗贯中',
    authorVi: 'La Quán Trung',
    blurbVi: 'Ngụy, Thục, Ngô tranh hùng cuối thời Hán: Lưu Bị, Quan Vũ, Trương Phi, Tào Tháo, Gia Cát Lượng.',
    chapterCount: 120,
    level: 8,
    kind: 'classic',
    gutenbergId: 23950,
    sourceRepo: 'https://github.com/GITenberg/-----_23950',
    sourceCommit: '9ee977d56a573ec8f2239075559ef0ccca0b2070',
  },
  {
    id: 'shuihu',
    titleZh: '水浒传',
    titleVi: 'Thủy Hử',
    authorZh: '施耐庵',
    authorVi: 'Thi Nại Am',
    blurbVi: '108 hảo hán Lương Sơn Bạc (bản 70 hồi của Kim Thánh Thán, có phần mở đầu 楔子).',
    chapterCount: 71,
    level: 8,
    kind: 'classic',
    gutenbergId: 23863,
    sourceRepo: 'https://github.com/GITenberg/---_23863',
    sourceCommit: 'c87e4e172a2223559b25ada53345b94b2d20aaab',
  },
  {
    id: 'hongloumeng',
    titleZh: '红楼梦',
    titleVi: 'Hồng Lâu Mộng',
    authorZh: '曹雪芹',
    authorVi: 'Tào Tuyết Cần',
    blurbVi: 'Thăng trầm của gia tộc họ Giả qua Giả Bảo Ngọc, Lâm Đại Ngọc và Tiết Bảo Thoa.',
    chapterCount: 120,
    level: 8,
    kind: 'classic',
    gutenbergId: 24264,
    sourceRepo: 'https://github.com/GITenberg/---_24264',
    sourceCommit: 'f86ffb9dd67165e3e17c29ab3ea3d29fd5d00d34',
  },
];

/**
 * Later public-domain works, all real published books from Project Gutenberg. Their authors died more than
 * 50 years ago (public domain in Vietnam and China) and the books were first published before 1931
 * (public domain in the USA). `split` says how build-library.ts finds the chapters: at the listed
 * `titles` (each a line of its own; `firstBefore` inserts the first title before that line when the
 * edition has no heading for it), or at 第…回 headings.
 */
export const MODERN: (ClassicMeta & {
  gutenbergId: number;
  sourceRepo: string;
  sourceCommit: string;
  split: 'titles' | 'hui';
  titles?: string[];
  firstBefore?: string;
})[] = [
  {
    id: 'chenlun',
    kind: 'modern',
    titleZh: '沉沦',
    titleVi: 'Trầm luân',
    authorZh: '郁达夫',
    authorVi: 'Úc Đạt Phu',
    blurbVi: 'Truyện vừa nổi tiếng (1921) về một du học sinh Trung Quốc cô đơn, trầm uất ở Nhật Bản. Văn bạch thoại hiện đại, câu tương đối dễ hơn Lỗ Tấn.',
    chapterCount: 8,
    level: 6,
    year: 1921,
    gutenbergId: 27636,
    sourceRepo: 'https://github.com/GITenberg/--_27636',
    sourceCommit: '04caf768ce66166795d7bbaa2a876ff3251882f9',
    split: 'titles',
    titles: ['一', '二', '三', '四', '五', '六', '七', '八'],
    firstBefore: '他近來覺得孤冷得可憐',
  },
  {
    id: 'nahan',
    kind: 'modern',
    titleZh: '呐喊',
    titleVi: 'Gào thét',
    authorZh: '鲁迅',
    authorVi: 'Lỗ Tấn',
    blurbVi: 'Tập truyện ngắn đầu tiên của Lỗ Tấn (1923): Cố hương, Khổng Ất Kỷ, AQ chính truyện, Nhật ký người điên… Tiếng Trung hiện đại thật, câu dài và nhiều từ văn viết.',
    chapterCount: 15,
    level: 7,
    year: 1923,
    gutenbergId: 27166,
    sourceRepo: 'https://github.com/GITenberg/--_27166',
    sourceCommit: 'a46bd11915390c86901785379c332b90232c1da0',
    split: 'titles',
    titles: ['《吶喊》自序', '一件小事', '狂人日記', '鴨的喜劇', '端午節', '故鄉', '孔乙己', '藥', '阿Q正傳', '兔和貓', '社戲', '風波', '頭發的故事', '明天', '白光'],
  },
  {
    id: 'zhaohua',
    kind: 'modern',
    titleZh: '朝花夕拾',
    titleVi: 'Hoa sớm nhặt chiều',
    authorZh: '鲁迅',
    authorVi: 'Lỗ Tấn',
    blurbVi: 'Tản văn hồi ký về tuổi thơ và thời du học (1928): A Trường và Sơn Hải Kinh, Thầy Fujino… Theo bản Project Gutenberg (thiếu hai bài).',
    chapterCount: 10,
    level: 7,
    year: 1928,
    gutenbergId: 25271,
    sourceRepo: 'https://github.com/GITenberg/----_25271',
    sourceCommit: 'ea2c909233573b4d2464ac08710b05bc1dc155cd',
    split: 'titles',
    titles: ['小引', '狗·貓·鼠', '阿長與山海經', '《二十四孝圖》', '五猖會', '無常', '瑣記', '藤野先生', '范愛農', '后記'],
  },
  {
    id: 'laocan',
    kind: 'classic',
    titleZh: '老残游记',
    titleVi: 'Lão Tàn du ký',
    authorZh: '刘鹗',
    authorVi: 'Lưu Ngạc',
    blurbVi: 'Tiểu thuyết cuối đời Thanh (1907): thầy lang rong Lão Tàn đi khắp Sơn Đông, chứng kiến quan lại tàn ác. Bạch thoại gần hiện đại, dễ hơn bốn bộ kinh điển.',
    chapterCount: 20,
    level: 7,
    year: 1907,
    gutenbergId: 25124,
    sourceRepo: 'https://github.com/GITenberg/----_25124',
    sourceCommit: 'f73da5c7b772f8873efc4ca1c4916c5009cd5ae2',
    split: 'hui',
  },
];

/** Every work in the library, easiest first. */
export const LIBRARY: ClassicMeta[] = [...MODERN, ...CLASSICS].sort((a, b) => a.level - b.level);

export const CLASSIC_NOTE_VI =
  'Văn bạch thoại thời Minh–Thanh: nhiều từ cổ, khó hơn truyện hiện đại. Văn bản công cộng (public domain), đã chuyển sang chữ giản thể.';
