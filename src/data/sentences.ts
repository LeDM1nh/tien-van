// Sentence patterns (Cấu trúc câu): how to build Chinese sentences, from the simplest to common
// complex sentences, each compared with Vietnamese word order. Written for Tiên Văn. Example
// sentences are split into chunks with "/" for the word-order exercise; pinyin is generated in the app.

export interface SentenceExample {
  /** Chunks separated by "/" (the exercise shuffles them). Punctuation belongs to a chunk. */
  zh: string;
  vi: string;
}

export interface SentencePattern {
  id: string;
  titleVi: string;
  /** The pattern as a formula; Chinese parts stay Chinese. */
  formula: string;
  explainVi: string;
  /** How it differs from Vietnamese (the usual mistake), if it does. */
  contrastVi?: string;
  /** A real speaker's recording of the pattern in audio-cmn, e.g. "一_就_". */
  audio?: string;
  examples: SentenceExample[];
}

export interface PatternLevel {
  id: string;
  titleVi: string;
  patterns: SentencePattern[];
}

const ex = (zh: string, vi: string): SentenceExample => ({ zh, vi });

export const SENTENCE_LEVELS: PatternLevel[] = [
  {
    id: 'basic',
    titleVi: 'Câu cơ bản',
    patterns: [
      {
        id: 'svo',
        titleVi: 'Chủ ngữ – động từ – tân ngữ',
        formula: 'Chủ ngữ + Động từ + Tân ngữ',
        explainVi: 'Trật tự cơ bản giống tiếng Việt. Động từ không đổi theo thì hay theo người.',
        examples: [ex('我/喝/咖啡。', 'Tôi uống cà phê.'), ex('他/学习/中文。', 'Anh ấy học tiếng Trung.'), ex('我们/看/电影。', 'Chúng tôi xem phim.')],
      },
      {
        id: 'shi',
        titleVi: 'Câu với 是 (là)',
        formula: 'A + 是 + B',
        explainVi: '是 nối hai danh từ: A là B. Phủ định: 不是.',
        contrastVi: 'Không dùng 是 trước tính từ: nói 他很高, không nói 他是高.',
        examples: [ex('我/是/越南人。', 'Tôi là người Việt Nam.'), ex('她/不是/老师。', 'Cô ấy không phải là giáo viên.'), ex('这/是/我的/手机。', 'Đây là điện thoại của tôi.')],
      },
      {
        id: 'adj',
        titleVi: 'Câu tính từ với 很',
        formula: 'Chủ ngữ + 很 + Tính từ',
        explainVi: 'Tính từ làm vị ngữ trực tiếp, thường có 很 đứng trước (ở đây 很 gần như không mang nghĩa “rất”).',
        contrastVi: 'Bỏ 很 thì câu nghe như đang so sánh: 今天冷 = hôm nay (thì) lạnh (còn hôm khác thì không).',
        examples: [ex('今天/很/冷。', 'Hôm nay lạnh.'), ex('这个/菜/很/好吃。', 'Món này ngon.'), ex('他/工作/很/忙。', 'Công việc của anh ấy bận.')],
      },
      {
        id: 'neg',
        titleVi: 'Phủ định với 不 và 没',
        formula: '不 + Động từ/Tính từ · 没 + Động từ',
        explainVi: '不 phủ định thói quen, ý muốn, tương lai và tính từ. 没 (没有) phủ định việc đã xảy ra và phủ định 有.',
        contrastVi: 'Tiếng Việt chỉ có “không/chưa”; hãy nhớ: chuyện đã qua dùng 没, còn lại dùng 不. Không nói 不有, phải nói 没有.',
        examples: [ex('我/不/喝/酒。', 'Tôi không uống rượu.'), ex('他/昨天/没/来。', 'Hôm qua anh ấy không đến.'), ex('我/没有/时间。', 'Tôi không có thời gian.')],
      },
      {
        id: 'ma',
        titleVi: 'Câu hỏi có/không với 吗',
        formula: 'Câu kể + 吗？',
        explainVi: 'Thêm 吗 vào cuối câu kể là thành câu hỏi, trật tự từ giữ nguyên.',
        examples: [ex('你/是/学生/吗？', 'Bạn là sinh viên à?'), ex('你/喜欢/中国菜/吗？', 'Bạn có thích món Trung Quốc không?'), ex('明天/你/来/吗？', 'Ngày mai bạn đến không?')],
      },
      {
        id: 'wh',
        titleVi: 'Câu hỏi với từ để hỏi',
        formula: 'Từ để hỏi đứng ở vị trí của câu trả lời',
        explainVi: 'Giống tiếng Việt: hỏi cái gì thì đặt 什么 ở chỗ “cái gì”, hỏi ở đâu thì đặt 哪里 ở chỗ nơi chốn. Không thêm 吗.',
        examples: [ex('你/叫/什么/名字？', 'Bạn tên là gì?'), ex('你/去/哪里？', 'Bạn đi đâu?'), ex('这个/多少/钱？', 'Cái này bao nhiêu tiền?')],
      },
      {
        id: 'measure',
        titleVi: 'Số lượng với lượng từ',
        formula: 'Số / 这 / 那 + Lượng từ + Danh từ',
        explainVi: 'Giữa số (hoặc 这, 那) và danh từ luôn có lượng từ. 个 dùng được cho rất nhiều danh từ.',
        contrastVi: 'Tiếng Việt có thể nói “hai người”; tiếng Trung phải nói 两个人. Số 2 trước lượng từ là 两, không phải 二.',
        examples: [ex('我/买了/两/本/书。', 'Tôi đã mua hai quyển sách.'), ex('这/个/人/是/我/哥哥。', 'Người này là anh trai tôi.'), ex('我/有/三/个/朋友。', 'Tôi có ba người bạn.')],
      },
    ],
  },
  {
    id: 'order',
    titleVi: 'Trật tự từ khác tiếng Việt',
    patterns: [
      {
        id: 'time-place',
        titleVi: 'Thời gian và nơi chốn đứng trước động từ',
        formula: 'Chủ ngữ + Thời gian + 在 + Nơi chốn + Động từ + Tân ngữ',
        explainVi: 'Thời gian đứng sau chủ ngữ (hoặc đầu câu), rồi đến nơi chốn với 在, cuối cùng mới đến hành động.',
        contrastVi: 'Ngược với tiếng Việt: “Tôi họp ở công ty ngày mai” phải nói 我明天在公司开会, không nói 我开会在公司明天.',
        examples: [ex('我/明天/在/公司/开会。', 'Ngày mai tôi họp ở công ty.'), ex('他/每天/在/家/做饭。', 'Ngày nào anh ấy cũng nấu cơm ở nhà.'), ex('我们/晚上/在/饭店/吃饭。', 'Buổi tối chúng tôi ăn cơm ở nhà hàng.')],
      },
      {
        id: 'de',
        titleVi: 'Định ngữ với 的 đứng trước danh từ',
        formula: 'Người sở hữu / Tính từ / Mệnh đề + 的 + Danh từ',
        explainVi: 'Mọi thành phần bổ nghĩa đều đứng trước danh từ và nối bằng 的. Với người thân thiết có thể bỏ 的: 我妈妈.',
        contrastVi: 'Ngược với tiếng Việt: “điện thoại của tôi” = 我的手机; “món mẹ tôi nấu” = 我妈妈做的菜.',
        examples: [ex('这/是/我/妈妈/做/的/菜。', 'Đây là món mẹ tôi nấu.'), ex('我/喜欢/红色/的/车。', 'Tôi thích chiếc xe màu đỏ.'), ex('他/是/我/最好/的/朋友。', 'Anh ấy là người bạn tốt nhất của tôi.')],
      },
      {
        id: 'bi',
        titleVi: 'So sánh với 比',
        formula: 'A + 比 + B + Tính từ',
        explainVi: 'A hơn B về mặt nào đó. Muốn nói hơn bao nhiêu thì thêm vào sau tính từ: 比他大两岁.',
        contrastVi: 'Tiếng Việt: “A cao hơn B”; tiếng Trung: A 比 B 高. Không thêm 很 sau 比.',
        examples: [ex('今天/比/昨天/热。', 'Hôm nay nóng hơn hôm qua.'), ex('我/哥哥/比/我/高。', 'Anh trai tôi cao hơn tôi.'), ex('坐/地铁/比/坐/公交车/快。', 'Đi tàu điện ngầm nhanh hơn đi xe buýt.')],
      },
      {
        id: 'de-degree',
        titleVi: 'Bổ ngữ mức độ với 得',
        formula: 'Động từ + 得 + (很) + Tính từ',
        explainVi: 'Đánh giá một hành động làm như thế nào: nói nhanh, viết đẹp, chạy chậm.',
        contrastVi: 'Tiếng Việt “anh ấy nói nhanh” → 他说得很快, phải có 得. Nếu có tân ngữ thì lặp động từ: 他说中文说得很好.',
        examples: [ex('他/说/得/很/快。', 'Anh ấy nói nhanh.'), ex('你/写/得/很/好。', 'Bạn viết rất tốt.'), ex('她/说/中文/说/得/很/流利。', 'Cô ấy nói tiếng Trung rất lưu loát.')],
      },
    ],
  },
  {
    id: 'aspect',
    titleVi: 'Diễn đạt thời gian của hành động',
    patterns: [
      {
        id: 'le',
        titleVi: 'Hoàn thành với 了',
        formula: 'Động từ + 了 (+ Tân ngữ)',
        explainVi: '了 sau động từ cho biết hành động đã hoàn thành. 了 ở cuối câu cho biết tình hình đã thay đổi.',
        contrastVi: 'Phủ định không dùng 了: 我没吃早饭, không nói 我没吃了早饭.',
        examples: [ex('我/吃/了/早饭。', 'Tôi đã ăn sáng.'), ex('他/买/了/一/辆/车。', 'Anh ấy đã mua một chiếc xe.'), ex('下雨/了。', 'Trời mưa rồi.')],
      },
      {
        id: 'zai',
        titleVi: 'Đang làm với 在 / 正在',
        formula: 'Chủ ngữ + 正在/在 + Động từ',
        explainVi: '正在 hoặc 在 trước động từ: hành động đang diễn ra.',
        examples: [ex('他/正在/打/电话。', 'Anh ấy đang gọi điện thoại.'), ex('我/在/学习/中文。', 'Tôi đang học tiếng Trung.'), ex('他们/正在/开会。', 'Họ đang họp.')],
      },
      {
        id: 'guo',
        titleVi: 'Đã từng với 过',
        formula: 'Động từ + 过 (+ Tân ngữ)',
        explainVi: '过 cho biết đã có trải nghiệm này (ít nhất một lần). Phủ định: 没 + Động từ + 过.',
        examples: [ex('我/去/过/北京。', 'Tôi đã từng đi Bắc Kinh.'), ex('你/吃/过/饺子/吗？', 'Bạn đã từng ăn sủi cảo chưa?'), ex('我/没/见/过/他。', 'Tôi chưa từng gặp anh ấy.')],
      },
      {
        id: 'modal',
        titleVi: 'Muốn, cần, biết, có thể',
        formula: 'Chủ ngữ + 想/要/会/能 + Động từ',
        explainVi: '想 muốn, 要 cần/sẽ, 会 biết làm (học được) hoặc sẽ, 能 có thể (có điều kiện). Đứng trước động từ chính.',
        examples: [ex('我/想/学/中文。', 'Tôi muốn học tiếng Trung.'), ex('他/会/开车。', 'Anh ấy biết lái xe.'), ex('明天/我/不/能/来。', 'Ngày mai tôi không thể đến.')],
      },
    ],
  },
  {
    id: 'advanced',
    titleVi: 'Câu ghép và cấu trúc thường gặp',
    patterns: [
      {
        id: 'yinwei',
        titleVi: 'Nguyên nhân – kết quả',
        formula: '因为 + Nguyên nhân，所以 + Kết quả',
        explainVi: 'Có thể dùng cả cặp hoặc chỉ một trong hai từ.',
        examples: [ex('因为/下雨，/所以/我/不/去/了。', 'Vì trời mưa nên tôi không đi nữa.'), ex('因为/太/累/了，/他/很/早/就/睡/了。', 'Vì quá mệt nên anh ấy ngủ rất sớm.')],
      },
      {
        id: 'suiran',
        titleVi: 'Tuy… nhưng…',
        formula: '虽然 + A，但是 + B',
        explainVi: 'Nêu một điều rồi nói điều trái ngược. Tiếng Trung thường dùng cả cặp, khác với tiếng Anh.',
        examples: [ex('虽然/很/累，/但是/我/很/高兴。', 'Tuy mệt nhưng tôi rất vui.'), ex('虽然/他/是/中国人，/但是/他/不/会/做饭。', 'Tuy là người Trung Quốc nhưng anh ấy không biết nấu ăn.')],
      },
      {
        id: 'ruguo',
        titleVi: 'Nếu… thì…',
        formula: '如果 + Điều kiện，(Chủ ngữ) + 就 + Kết quả',
        explainVi: '就 đứng sau chủ ngữ của vế sau, trước động từ.',
        contrastVi: 'Tiếng Việt “thì” đứng trước chủ ngữ; 就 đứng sau chủ ngữ: 我们就不去, không nói 就我们不去.',
        examples: [ex('如果/明天/下雨，/我们/就/不/去。', 'Nếu ngày mai mưa thì chúng tôi không đi.'), ex('如果/你/有/问题，/就/问/我。', 'Nếu bạn có câu hỏi thì hỏi tôi.')],
      },
      {
        id: 'yi-jiu',
        titleVi: 'Vừa… là…',
        formula: 'Chủ ngữ + 一 + Hành động 1 + 就 + Hành động 2',
        explainVi: 'Hành động 2 xảy ra ngay sau hành động 1.',
        audio: '一_就_',
        examples: [ex('我/一/到/家/就/睡觉/了。', 'Tôi vừa về đến nhà là đi ngủ.'), ex('他/一/下班/就/去/健身房。', 'Anh ấy vừa tan làm là đi phòng tập.')],
      },
      {
        id: 'ba',
        titleVi: 'Câu chữ 把 (xử lý tân ngữ)',
        formula: 'Chủ ngữ + 把 + Tân ngữ + Động từ + Thành phần khác',
        explainVi: 'Đưa tân ngữ lên trước động từ để nói mình làm gì với nó và kết quả ra sao. Động từ không đứng một mình: phải có 了, bổ ngữ, hoặc nơi chốn đi kèm.',
        examples: [ex('请/把/门/关上。', 'Làm ơn đóng cửa lại.'), ex('我/把/作业/做/完/了。', 'Tôi đã làm xong bài tập.'), ex('他/把/书/放/在/桌子上/了。', 'Anh ấy đặt quyển sách lên bàn.')],
      },
      {
        id: 'bei',
        titleVi: 'Câu bị động với 被',
        formula: 'Đối tượng + 被 + (Người làm) + Động từ + Thành phần khác',
        explainVi: 'Giống “bị” trong tiếng Việt, thường dùng cho việc không mong muốn.',
        examples: [ex('我的/手机/被/偷/了。', 'Điện thoại của tôi bị lấy cắp rồi.'), ex('蛋糕/被/弟弟/吃/完/了。', 'Bánh kem bị em trai ăn hết rồi.')],
      },
      {
        id: 'yuelaiyue',
        titleVi: 'Càng ngày càng…',
        formula: 'Chủ ngữ + 越来越 + Tính từ',
        explainVi: 'Diễn tả sự thay đổi dần dần.',
        audio: '越来越_',
        examples: [ex('天气/越来越/冷/了。', 'Thời tiết càng ngày càng lạnh.'), ex('他/的/中文/越来越/好。', 'Tiếng Trung của anh ấy càng ngày càng giỏi.')],
      },
      {
        id: 'chule',
        titleVi: 'Ngoài… ra',
        formula: '除了 + A + 以外，(Chủ ngữ) + 还/也/都 + …',
        explainVi: '除了…以外，还/也 = ngoài A còn có thêm; 除了…以外，都 = trừ A ra, tất cả đều.',
        audio: '除了_以外',
        examples: [ex('除了/中文/以外，/他/还/会/说/英文。', 'Ngoài tiếng Trung, anh ấy còn biết nói tiếng Anh.'), ex('除了/他/以外，/我们/都/去/了。', 'Trừ anh ấy ra, chúng tôi đều đi rồi.')],
      },
    ],
  },
];
