// The built-in classic-novel library. Texts live in public/data/classics/<id>.json.gz (built by
// scripts/build-classics.ts) and are only downloaded into the browser when the reader opens one.

export interface ClassicMeta {
  id: string;
  /**
   * classic = Ming–Qing novel, modern = early 20th-century public-domain literature,
   * news = a collection of real news reports from Chinese Wikinews (CC BY).
   */
  kind?: 'classic' | 'modern' | 'news';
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
  /** Licence of a work that is not public domain, e.g. 'CC BY'. */
  license?: string;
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

/** One Wikinews article, pinned to the revision the text was built from. */
export interface NewsItem {
  title: string;
  revid: number;
  /** Wikinews category the article was picked from; groups the headline collection into chapters. */
  topic?: string;
}

export const WIKINEWS = 'https://zh.wikinews.org';

/**
 * Real news reports from Chinese Wikinews, written by its contributors and released under Creative
 * Commons Attribution (CC BY 2.5 for older articles, CC BY 4.0 for later ones). Wikinews was closed in
 * 2026; the archive stays online. scripts/build-news.ts builds each collection from the pinned revisions,
 * keeps the date and title of every report and ends it with its credit line. Articles were picked from
 * the science, technology, health, culture, economy, environment, weather, transport, education, sport,
 * society and world categories by their measured HSK level; no text was rewritten or simplified.
 */
export const NEWS: (ClassicMeta & {
  kind: 'news';
  license: string;
  /** articles = one chapter per report; headlines = only the dated headlines, one chapter per topic. */
  format: 'articles' | 'headlines';
  articles: NewsItem[];
})[] = [
  {
    id: 'news-headlines',
    kind: 'news',
    titleZh: '新闻标题',
    titleVi: 'Tiêu đề tin tức',
    authorZh: '维基新闻',
    authorVi: 'Wikinews',
    blurbVi: '55 tiêu đề tin thật (2006–2024), xếp theo chủ đề: công nghệ, kinh tế, giáo dục, giao thông, thời tiết… Câu ngắn kiểu báo chí, mỗi tiêu đề kèm ngày đăng.',
    chapterCount: 11,
    level: 4,
    license: 'CC BY',
    format: 'headlines',
    articles: [
      { title: "大陸旅行團來台發生重大車禍 六死十五傷", revid: 108923, topic: '交通' },
      { title: "中國新幹線列車今起投入服務", revid: 108876, topic: '交通' },
      { title: "臺南鐵路地下化座談會 自救會鬧場", revid: 108215, topic: '交通' },
      { title: "臺南鐵路地下化座談會 第4場取消", revid: 109020, topic: '交通' },
      { title: "JR东海一列车冒进道口 紧急停止信号", revid: 286023, topic: '交通' },
      { title: "JR东日本一列车开着门发车", revid: 286022, topic: '交通' },
      { title: "2008年Nike台北路跑 改制後新上路", revid: 35587, topic: '体育' },
      { title: "2008國際自由車環台賽 台中站大轉變", revid: 35716, topic: '体育' },
      { title: "2007台北國道馬拉松 傳出選手死亡意外", revid: 109726, topic: '健康' },
      { title: "心理學家：「心理健康的重點是預防，而不是藥物治療」", revid: 187238, topic: '健康' },
      { title: "英格蘭從9月14日起禁止6人以上聚會", revid: 177960, topic: '健康' },
      { title: "《Baby Shark》成為YouTube觀看數最高影片", revid: 186897, topic: '国际' },
      { title: "《苹果日报》停办引起国际多方关注", revid: 201241, topic: '国际' },
      { title: "世界人口过80亿大关", revid: 218820, topic: '国际' },
      { title: "2011年6月中國大陸南部降雨頻繁", revid: 71932, topic: '天气' },
      { title: "美国多个地区受高温天气考验", revid: 85022, topic: '天气' },
      { title: "臺灣升大學指考週五登場", revid: 251222, topic: '教育' },
      { title: "湖北、北京宣布推迟学校开学时间", revid: 160512, topic: '教育' },
      { title: "31省区市明确返校时间 部分地区公布暑假时间", revid: 166337, topic: '教育' },
      { title: "飯卡手機進校園 改iPhone白屏", revid: 286453, topic: '教育' },
      { title: "2006年時報開卷好書頒獎", revid: 22983, topic: '文化' },
      { title: "北京實施單雙號隔日行車", revid: 110311, topic: '文化' },
      { title: "中國福建客家土樓列入世界遺產名錄", revid: 108490, topic: '文化' },
      { title: "7月19日已被宣布为\"反剽窃日\"", revid: 107320, topic: '文化' },
      { title: "2020年高考第二天 多地发生意外事件", revid: 168989, topic: '文化' },
      { title: "气候学家作出海平面变化新预测", revid: 84942, topic: '环境' },
      { title: "美国参议院听证会：中国环保说得多做得少", revid: 85162, topic: '环境' },
      { title: "中国男女性别比约为106.30", revid: 257293, topic: '社会' },
      { title: "民間電台三個月內暫改為網上廣播", revid: 108256, topic: '社会' },
      { title: "Sony Fair 2008 小型演唱會 首拉管制線 台北101關切", revid: 35762, topic: '社会' },
      { title: "亞洲70多個城市舉行環保關燈活動", revid: 109253, topic: '社会' },
      { title: "以色列再發生推土車亂衝事件", revid: 110615, topic: '社会' },
      { title: "美北方城市连续两夜发生骚乱", revid: 111511, topic: '社会' },
      { title: "拜登支持者全國上街慶祝", revid: 187500, topic: '社会' },
      { title: "中國人明年多放兩天假", revid: 286056, topic: '社会' },
      { title: "发现号升空倒计时开始", revid: 17900, topic: '科技' },
      { title: "2008台北國際電腦展 創新設計獎17強出列", revid: 36219, topic: '科技' },
      { title: "500年一遇的日全食", revid: 109663, topic: '科技' },
      { title: "四日本汽車公司召回340萬輛車", revid: 81917, topic: '科技' },
      { title: "Windows XP支持已于2014年4月8日结束", revid: 88320, topic: '科技' },
      { title: "美國計劃2030年送人類上火星", revid: 251212, topic: '科技' },
      { title: "中国政府承认网约车合法地位", revid: 110491, topic: '科技' },
      { title: "LG宣佈退出智能手機市場 七月底停產", revid: 199242, topic: '科技' },
      { title: "Internet Explorer服務支持停止", revid: 213846, topic: '科技' },
      { title: "中國人大代表：建議全面停止向未成年人提供網絡遊戲服務", revid: 286653, topic: '科技' },
      { title: "降價促銷 蘋果在中國面臨銷售下滑", revid: 286438, topic: '科技' },
      { title: "OpenAI推GPT-4o", revid: 286028, topic: '科技' },
      { title: "世界银行敦促中国发挥国际影响力", revid: 85170, topic: '经济' },
      { title: "澳門政府繼續向居民派錢", revid: 188444, topic: '经济' },
      { title: "北韓重提發展金剛山旅遊區", revid: 193047, topic: '经济' },
      { title: "美參議院通過總值2.3萬億美元的刺激經濟方案", revid: 193211, topic: '经济' },
      { title: "OECD下调明年全球经济增长预期", revid: 189647, topic: '经济' },
      { title: "兩會2021：李克強發表工作報告", revid: 286515, topic: '经济' },
      { title: "IMF預測今年全球經濟增長率為2.9%", revid: 286497, topic: '经济' },
      { title: "李克強結束十年中國總理任期 告別講話提「人在幹天在看」", revid: 286824, topic: '经济' },
    ],
  },
  {
    id: 'news-easy',
    kind: 'news',
    titleZh: '短新闻',
    titleVi: 'Tin ngắn dễ đọc',
    authorZh: '维基新闻',
    authorVi: 'Wikinews',
    blurbVi: '27 bản tin ngắn thật (2006–2024): ngày nghỉ lễ, dự báo thời tiết, dân số thế giới, trò chơi điện tử, tàu hỏa Nhật Bản… Những bài dễ nhất trong gần 3.000 bài đã đo.',
    chapterCount: 27,
    level: 5,
    license: 'CC BY',
    format: 'articles',
    articles: [
      { title: "中国男女性别比约为106.30", revid: 257293 },
      { title: "中国2008年之前不批准VoIP业务 Skype在中国遭泼冷水", revid: 2771 },
      { title: "全世界五岁以下的儿童四分之一营养不良", revid: 107836 },
      { title: "Webware票選出爐 維基百科入選Top 5", revid: 41116 },
      { title: "中国2009年放假安排出台 市民享受8天中秋国庆长假", revid: 49632 },
      { title: "中国高校毕业生就业形势严峻 11部委共同举办网络招聘会", revid: 49635 },
      { title: "九江长江大桥大修整 今日正式动工", revid: 50082 },
      { title: "2009年新年将会迟一秒到来", revid: 50078 },
      { title: "世界银行敦促中国发挥国际影响力", revid: 85170 },
      { title: "Windows XP支持已于2014年4月8日结束", revid: 88320 },
      { title: "全球人口平均壽命達71歲", revid: 125072 },
      { title: "中國化學會第30屆學術年會於大連召開", revid: 105794 },
      { title: "手游占游戏产业收入半壁江山 网页游戏萎缩", revid: 110947 },
      { title: "日本第1次气象商务洽谈会将于本月30日开幕", revid: 139693 },
      { title: "2018年6月10日深圳天气预报", revid: 126991 },
      { title: "2018年6月9日深圳天气预报", revid: 126846 },
      { title: "天津一飯店推出「男女版」盒飯", revid: 176466 },
      { title: "香港天文台日內兩度發黃色暴雨警告", revid: 178535 },
      { title: "海南爭取將游泳納入中考體育考試自選項目", revid: 180633 },
      { title: "世界首名VTuber绊爱宣布将无限期停止活动", revid: 207743 },
      { title: "世界人口过80亿大关", revid: 218820 },
      { title: "E3電玩遊戲博覽會停辦", revid: 286019 },
      { title: "IMF預測今年全球經濟增長率為2.9%", revid: 286497 },
      { title: "斯坦福AI研究所发布2023年AI指数 报告人工智能最新进展", revid: 286800 },
      { title: "中國人明年多放兩天假", revid: 286056 },
      { title: "JR东海一列车冒进道口 紧急停止信号", revid: 286023 },
      { title: "JR东日本一列车开着门发车", revid: 286022 },
    ],
  },
  {
    id: 'news-6',
    kind: 'news',
    titleZh: '新闻',
    titleVi: 'Tin tức',
    authorZh: '维基新闻',
    authorVi: 'Wikinews',
    blurbVi: '32 bản tin thật (2008–2025) thuộc 12 chủ đề, mỗi chủ đề ba bài mới nhất ở mức HSK 6: Apple và App Store, dân số Trung Quốc, tàu điện ngầm Bắc Kinh, động đất Thổ Nhĩ Kỳ…',
    chapterCount: 32,
    level: 6,
    license: 'CC BY',
    format: 'articles',
    articles: [
      { title: "美國控蘋果壟斷手機市場", revid: 286365 },
      { title: "歐盟iPhone用戶可不倚賴App Store下載App", revid: 286276 },
      { title: "中國科技部長：ChatGPT算法質量高 亦指推進6G研發", revid: 286667 },
      { title: "經濟學家預測中國大陸結束清零政策時間", revid: 218922 },
      { title: "三歲女孩當吃播 被餵到70斤", revid: 176207 },
      { title: "美國宣布新冠病毒為國家緊急事件 實施入境限制", revid: 160052 },
      { title: "一位从非洲归来的俄国旅行者教了一堂不同寻常的爱国课", revid: 286047 },
      { title: "B站上傳照片原神活動 意外曝光用戶私人相片", revid: 286607 },
      { title: "中国女性平均初婚年龄升至26.3岁", revid: 286643 },
      { title: "中國出現六十年來首次人口收縮", revid: 222868 },
      { title: "中国将改革居民阶梯电价制度", revid: 201504 },
      { title: "中國內地去年GDP增長2.3%", revid: 195142 },
      { title: "气候学家作出海平面变化新预测", revid: 84942 },
      { title: "土耳其和敘利亞的地震死亡人數達到41,000", revid: 286746 },
      { title: "黃雨警告生效 深水埗區錄得約70毫米的雨量", revid: 180193 },
      { title: "菲律賓東北部近海有熱帶低壓生成", revid: 174303 },
      { title: "新干线检修员触电烧重伤", revid: 286245 },
      { title: "北京地鐵列車追尾 車廂脫軌分離", revid: 286131 },
      { title: "星馬宣布終止隆新高鐵項目", revid: 193811 },
      { title: "湖北武汉一考生偷拍高考数学试题", revid: 200521 },
      { title: "中國國務院：2025年全國普通話普及率達85%", revid: 286058 },
      { title: "浙江一所小學開啟紫外線燈，超過百人受傷", revid: 177772 },
      { title: "臺北辦世大運 選手狂吃鹽酥雞", revid: 119758 },
      { title: "横滨世乒赛落幕 中国队包揽金牌", revid: 109283 },
      { title: "百威勝勝出愛彼錶女皇盃", revid: 54067 },
      { title: "中国部分铁路车次春运期间因客流不足停运", revid: 196004 },
      { title: "中文維基百科第十八次動員令開始舉行", revid: 176518 },
      { title: "受台风海贝思影响 日本多所高校入学考试延期", revid: 160488 },
      { title: "LV Monogram 彩色板本停產", revid: 99810 },
      { title: "八國集團峰會日本揭幕多項議題受關注", revid: 108621 },
      { title: "G8峰會日本不望擴大編制石油問題受關注", revid: 109433 },
      { title: "《自然》：地核停止旋轉並逆轉，白晝變長 感覺白天變長了可能並非幻覺", revid: 224242 },
    ],
  },
];

/** Every work in the library, easiest first. */
export const LIBRARY: ClassicMeta[] = [...NEWS, ...MODERN, ...CLASSICS].sort((a, b) => a.level - b.level);

export const CLASSIC_NOTE_VI =
  'Văn bạch thoại thời Minh–Thanh: nhiều từ cổ, khó hơn truyện hiện đại. Văn bản công cộng (public domain), đã chuyển sang chữ giản thể.';
