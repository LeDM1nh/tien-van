// The built-in classic-novel library. Texts live in public/data/classics/<id>.json.gz (built by
// scripts/build-classics.ts) and are only downloaded into the browser when the reader opens one.

export interface ClassicMeta {
  id: string;
  /** classic = Ming–Qing novel, modern = early 20th-century public-domain literature, graded = original story written for Tiên Văn. */
  kind?: 'classic' | 'modern' | 'graded';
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
 * Modern public-domain works. Lu Xun (1881–1936) is in the public domain in Vietnam and China (life + 50
 * years) and these books were first published before 1931, so they are public domain in the USA too.
 */
export const MODERN: (ClassicMeta & { gutenbergId: number; sourceRepo: string; sourceCommit: string; titles: string[] })[] = [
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
    titles: ['小引', '狗·貓·鼠', '阿長與山海經', '《二十四孝圖》', '五猖會', '無常', '瑣記', '藤野先生', '范愛農', '后記'],
  },
];

/** Short graded stories written for Tiên Văn (content/graded/*.txt), original work in this repository. */
export const GRADED: (ClassicMeta & { file: string })[] = [
  {
    id: 'graded-xiaoming',
    kind: 'graded',
    titleZh: '小明上山',
    titleVi: 'Tiểu Minh lên núi',
    authorZh: '仙文',
    authorVi: 'Tiên Văn (truyện soạn cho người mới học)',
    blurbVi: 'Cậu bé gặp một ông lão trên núi và học cách ngồi thở. Câu rất ngắn, từ HSK 1–2.',
    chapterCount: 4,
    level: 2,
    file: 'hsk2-xiaoming.txt',
  },
  {
    id: 'graded-feijian',
    kind: 'graded',
    titleZh: '会飞的剑',
    titleVi: 'Thanh kiếm biết bay',
    authorZh: '仙文',
    authorVi: 'Tiên Văn (truyện soạn cho người mới học)',
    blurbVi: 'Cô bé nhặt được một thanh kiếm dưới sông, và thanh kiếm dẫn cô tới một môn phái. Từ HSK 1–3.',
    chapterCount: 4,
    level: 3,
    file: 'hsk3-feijian.txt',
  },
  {
    id: 'graded-shanmen',
    kind: 'graded',
    titleZh: '山门里的第一年',
    titleVi: 'Năm đầu trong sơn môn',
    authorZh: '仙文',
    authorVi: 'Tiên Văn (truyện soạn cho người mới học)',
    blurbVi: 'Kỳ thi nhập môn của Thanh Vân Tông và năm đầu làm đệ tử. Từ HSK 1–4, vài từ tu tiên như 修炼, 灵气.',
    chapterCount: 4,
    level: 4,
    file: 'hsk4-shanmen.txt',
  },
];

/** Every work in the library, easiest first. */
export const LIBRARY: ClassicMeta[] = [...GRADED, ...MODERN, ...CLASSICS].sort((a, b) => a.level - b.level);

export const CLASSIC_NOTE_VI =
  'Văn bạch thoại thời Minh–Thanh: nhiều từ cổ, khó hơn truyện hiện đại. Văn bản công cộng (public domain), đã chuyển sang chữ giản thể.';
