// Construction vocabulary (Từ vựng xây dựng): common characters and words used on building sites,
// with pinyin and Vietnamese meanings. Written for Tiên Văn; pinyin is checked against pinyin-pro in
// tests/construction.test.ts. Hán Việt readings and HSK levels are looked up at runtime.

export interface ConstructionWord {
  zh: string;
  /** Pinyin with tone marks, one syllable per Han character, separated by spaces. */
  py: string;
  vi: string;
  /** For single characters: words on this page that use it. */
  examples?: string[];
}

export interface ConstructionGroup {
  id: string;
  titleVi: string;
  noteVi: string;
  words: ConstructionWord[];
}

const w = (zh: string, py: string, vi: string, examples?: string[]): ConstructionWord => ({ zh, py, vi, examples });

export const CONSTRUCTION: ConstructionGroup[] = [
  {
    id: 'chars',
    titleVi: 'Chữ thường gặp',
    noteVi: 'Những chữ đơn xuất hiện nhiều nhất trên công trường. Biết chữ thì đoán được nghĩa của cả từ ghép.',
    words: [
      w('建', 'jiàn', 'xây dựng, lập', ['建筑']),
      w('筑', 'zhù', 'xây, đắp', ['建筑', '浇筑']),
      w('施', 'shī', 'thi hành, tiến hành', ['施工']),
      w('工', 'gōng', 'công việc; thợ', ['工地', '工人', '工程']),
      w('土', 'tǔ', 'đất', ['混凝土', '推土机']),
      w('石', 'shí', 'đá', ['石子', '石灰']),
      w('砂', 'shā', 'cát', ['砂浆']),
      w('泥', 'ní', 'bùn; vữa', ['水泥']),
      w('灰', 'huī', 'vôi; xám', ['石灰', '抹灰']),
      w('浆', 'jiāng', 'vữa lỏng, chất sệt', ['砂浆']),
      w('木', 'mù', 'gỗ', ['木板']),
      w('钢', 'gāng', 'thép', ['钢筋', '钢管']),
      w('铁', 'tiě', 'sắt', ['铁丝']),
      w('砖', 'zhuān', 'gạch', ['瓷砖']),
      w('墙', 'qiáng', 'tường', ['砌墙', '墙体']),
      w('梁', 'liáng', 'dầm, xà', ['横梁']),
      w('柱', 'zhù', 'cột', ['柱子']),
      w('板', 'bǎn', 'tấm, ván; sàn', ['木板', '楼板', '模板']),
      w('基', 'jī', 'nền, móng', ['地基', '基础']),
      w('桩', 'zhuāng', 'cọc', ['打桩']),
      w('顶', 'dǐng', 'mái; đỉnh', ['屋顶']),
      w('层', 'céng', 'tầng, lớp', ['楼层']),
      w('管', 'guǎn', 'ống', ['钢管']),
      w('线', 'xiàn', 'dây; đường', []),
      w('焊', 'hàn', 'hàn (kim loại)', ['电焊']),
      w('砌', 'qì', 'xây (gạch, đá)', ['砌墙']),
      w('浇', 'jiāo', 'đổ, tưới (bê tông)', ['浇筑']),
      w('挖', 'wā', 'đào', ['挖掘机']),
      w('架', 'jià', 'giàn, khung', ['脚手架']),
      w('吊', 'diào', 'cẩu, treo', ['吊车', '塔吊']),
    ],
  },
  {
    id: 'site',
    titleVi: 'Công trường và an toàn',
    noteVi: 'Từ trên biển báo, trong giao ban và khi nói chuyện với quản lý.',
    words: [
      w('工地', 'gōng dì', 'công trường'),
      w('施工', 'shī gōng', 'thi công'),
      w('工程', 'gōng chéng', 'công trình; kỹ thuật'),
      w('建筑', 'jiàn zhù', 'xây dựng; công trình kiến trúc'),
      w('安全帽', 'ān quán mào', 'mũ bảo hộ'),
      w('安全带', 'ān quán dài', 'dây an toàn'),
      w('手套', 'shǒu tào', 'găng tay'),
      w('注意安全', 'zhù yì ān quán', 'chú ý an toàn'),
      w('禁止', 'jìn zhǐ', 'cấm'),
      w('危险', 'wēi xiǎn', 'nguy hiểm'),
      w('事故', 'shì gù', 'sự cố, tai nạn'),
      w('进度', 'jìn dù', 'tiến độ'),
      w('质量', 'zhì liàng', 'chất lượng'),
      w('验收', 'yàn shōu', 'nghiệm thu'),
      w('加班', 'jiā bān', 'tăng ca, làm thêm giờ'),
    ],
  },
  {
    id: 'materials',
    titleVi: 'Vật liệu',
    noteVi: 'Vật liệu xây dựng cơ bản.',
    words: [
      w('水泥', 'shuǐ ní', 'xi măng'),
      w('混凝土', 'hùn níng tǔ', 'bê tông'),
      w('钢筋', 'gāng jīn', 'cốt thép, thép thanh'),
      w('砂浆', 'shā jiāng', 'vữa'),
      w('沙子', 'shā zi', 'cát'),
      w('石子', 'shí zǐ', 'đá dăm, sỏi'),
      w('石灰', 'shí huī', 'vôi'),
      w('木板', 'mù bǎn', 'ván gỗ'),
      w('钢管', 'gāng guǎn', 'ống thép'),
      w('铁丝', 'tiě sī', 'dây thép (buộc)'),
      w('瓷砖', 'cí zhuān', 'gạch men, gạch ốp lát'),
      w('玻璃', 'bō li', 'kính, thủy tinh'),
      w('油漆', 'yóu qī', 'sơn'),
      w('防水', 'fáng shuǐ', 'chống thấm'),
    ],
  },
  {
    id: 'structure',
    titleVi: 'Kết cấu và công việc',
    noteVi: 'Các bộ phận của công trình và việc làm trên công trường.',
    words: [
      w('地基', 'dì jī', 'nền móng'),
      w('基础', 'jī chǔ', 'móng; nền tảng'),
      w('打桩', 'dǎ zhuāng', 'đóng cọc'),
      w('柱子', 'zhù zi', 'cột'),
      w('横梁', 'héng liáng', 'dầm ngang'),
      w('楼板', 'lóu bǎn', 'sàn (bê tông)'),
      w('墙体', 'qiáng tǐ', 'thân tường'),
      w('屋顶', 'wū dǐng', 'mái nhà'),
      w('楼梯', 'lóu tī', 'cầu thang'),
      w('楼层', 'lóu céng', 'tầng (nhà)'),
      w('门窗', 'mén chuāng', 'cửa đi và cửa sổ'),
      w('模板', 'mú bǎn', 'ván khuôn, cốp pha'),
      w('浇筑', 'jiāo zhù', 'đổ (bê tông)'),
      w('砌墙', 'qì qiáng', 'xây tường'),
      w('抹灰', 'mǒ huī', 'trát (vữa)'),
    ],
  },
  {
    id: 'tools',
    titleVi: 'Máy móc và dụng cụ',
    noteVi: 'Thiết bị và đồ nghề thường dùng.',
    words: [
      w('吊车', 'diào chē', 'xe cẩu'),
      w('塔吊', 'tǎ diào', 'cẩu tháp'),
      w('挖掘机', 'wā jué jī', 'máy xúc, máy đào'),
      w('推土机', 'tuī tǔ jī', 'máy ủi'),
      w('搅拌机', 'jiǎo bàn jī', 'máy trộn (bê tông)'),
      w('脚手架', 'jiǎo shǒu jià', 'giàn giáo'),
      w('梯子', 'tī zi', 'cái thang'),
      w('手推车', 'shǒu tuī chē', 'xe rùa, xe đẩy tay'),
      w('电焊', 'diàn hàn', 'hàn điện'),
      w('电钻', 'diàn zuàn', 'máy khoan'),
      w('锤子', 'chuí zi', 'cái búa'),
      w('扳手', 'bān shou', 'cờ lê'),
      w('卷尺', 'juǎn chǐ', 'thước cuộn'),
      w('水平仪', 'shuǐ píng yí', 'thước thủy, máy thủy bình'),
    ],
  },
  {
    id: 'people',
    titleVi: 'Con người, bản vẽ và đo lường',
    noteVi: 'Ai làm gì, và các đơn vị đọc trên bản vẽ.',
    words: [
      w('工人', 'gōng rén', 'công nhân'),
      w('工程师', 'gōng chéng shī', 'kỹ sư'),
      w('包工头', 'bāo gōng tóu', 'cai thầu, đội trưởng'),
      w('承包商', 'chéng bāo shāng', 'nhà thầu'),
      w('监理', 'jiān lǐ', 'giám sát (công trình)'),
      w('图纸', 'tú zhǐ', 'bản vẽ'),
      w('尺寸', 'chǐ cun', 'kích thước'),
      w('测量', 'cè liáng', 'đo đạc'),
      w('预算', 'yù suàn', 'dự toán'),
      w('平方米', 'píng fāng mǐ', 'mét vuông'),
      w('立方米', 'lì fāng mǐ', 'mét khối'),
      w('厘米', 'lí mǐ', 'xăng-ti-mét'),
      w('毫米', 'háo mǐ', 'mi-li-mét'),
      w('吨', 'dūn', 'tấn'),
    ],
  },
];
