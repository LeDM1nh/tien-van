// The built-in classic-novel library. Texts live in public/data/classics/<id>.json.gz (built by
// scripts/build-classics.ts) and are only downloaded into the browser when the reader opens one.

export interface ClassicMeta {
  id: string;
  titleZh: string;
  titleVi: string;
  authorZh: string;
  authorVi: string;
  blurbVi: string;
  chapterCount: number;
  gutenbergId: number;
  /** GITenberg mirror on GitHub and the commit the text was built from. */
  sourceRepo: string;
  sourceCommit: string;
}

export const CLASSICS: ClassicMeta[] = [
  {
    id: 'xiyouji',
    titleZh: '西游记',
    titleVi: 'Tây Du Ký',
    authorZh: '吴承恩',
    authorVi: 'Ngô Thừa Ân',
    blurbVi: 'Tôn Ngộ Không theo Đường Tăng sang Tây Thiên thỉnh kinh: tiên, yêu, phép thuật và tu luyện. Gần với truyện tiên hiệp nhất.',
    chapterCount: 100,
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
    gutenbergId: 24264,
    sourceRepo: 'https://github.com/GITenberg/---_24264',
    sourceCommit: 'f86ffb9dd67165e3e17c29ab3ea3d29fd5d00d34',
  },
];

export const CLASSIC_NOTE_VI =
  'Văn bạch thoại thời Minh–Thanh: nhiều từ cổ, khó hơn truyện hiện đại. Văn bản công cộng (public domain), đã chuyển sang chữ giản thể.';
