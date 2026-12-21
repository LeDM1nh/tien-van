// Sentence-building words (Từ ghép câu): the small, very frequent words that hold Chinese sentences
// together. Each has its role and an example sentence. Written for Tiên Văn; pinyin is checked in
// tests/vocab-lists.test.ts, and every example must contain its word.
import type { WordGroup } from './words';

const b = (zh: string, py: string, vi: string, roleVi: string, ex: string, exVi: string) => ({ zh, py, vi, roleVi, example: { zh: ex, vi: exVi } });

export const BUILDERS: WordGroup[] = [
  {
    id: 'core',
    titleVi: 'Khung câu: là, có, ở',
    noteVi: 'Ba động từ có mặt trong rất nhiều câu đầu tiên.',
    words: [
      b('是', 'shì', 'là', 'Nối hai danh từ: A 是 B. Không dùng trước tính từ.', '我是越南人。', 'Tôi là người Việt Nam.'),
      b('有', 'yǒu', 'có', 'Sở hữu, hoặc “ở đâu có cái gì”. Phủ định: 没有.', '我有一个妹妹。', 'Tôi có một em gái.'),
      b('在', 'zài', 'ở; đang', 'Trước nơi chốn: ở. Trước động từ: đang làm.', '他在家看书。', 'Anh ấy đọc sách ở nhà.'),
    ],
  },
  {
    id: 'negation',
    titleVi: 'Phủ định và mức độ',
    noteVi: 'Luôn đứng trước động từ hoặc tính từ.',
    words: [
      b('不', 'bù', 'không', 'Phủ định hiện tại, tương lai, thói quen, tính từ.', '我不喝咖啡。', 'Tôi không uống cà phê.'),
      b('没', 'méi', 'không, chưa', 'Phủ định việc đã xảy ra, và phủ định 有.', '他昨天没来。', 'Hôm qua anh ấy không đến.'),
      b('很', 'hěn', 'rất', 'Đứng trước tính từ làm vị ngữ.', '今天很热。', 'Hôm nay nóng.'),
      b('太', 'tài', 'quá', 'Thường đi với 了 ở cuối: 太…了.', '这个太贵了。', 'Cái này đắt quá.'),
      b('也', 'yě', 'cũng', 'Đứng sau chủ ngữ, trước động từ.', '我也是学生。', 'Tôi cũng là học sinh.'),
      b('都', 'dōu', 'đều', 'Tổng kết những gì đứng trước nó.', '我们都喜欢吃米饭。', 'Chúng tôi đều thích ăn cơm.'),
      b('还', 'hái', 'còn, vẫn', 'Vẫn tiếp diễn, hoặc thêm vào.', '他还在睡觉。', 'Anh ấy vẫn đang ngủ.'),
      b('就', 'jiù', 'thì, liền', 'Sớm, nhanh, hoặc kết quả: “thì”.', '我八点就到了。', 'Tôi tám giờ đã đến rồi.'),
    ],
  },
  {
    id: 'particles',
    titleVi: 'Trợ từ: 的, 了, 过, 着, 得',
    noteVi: 'Những chữ nhỏ xuất hiện nhiều nhất trong văn bản tiếng Trung.',
    words: [
      b('的', 'de', 'của; nối định ngữ', 'Đặt giữa phần bổ nghĩa và danh từ: 我的书, 红色的车.', '这是我的手机。', 'Đây là điện thoại của tôi.'),
      b('了', 'le', 'đã; rồi', 'Sau động từ: đã xong. Cuối câu: tình hình đã thay đổi.', '我吃饭了。', 'Tôi ăn cơm rồi.'),
      b('过', 'guo', 'đã từng', 'Sau động từ: đã có trải nghiệm này.', '我去过北京。', 'Tôi từng đi Bắc Kinh.'),
      b('着', 'zhe', 'đang (ở trạng thái)', 'Sau động từ: trạng thái kéo dài.', '门开着。', 'Cửa đang mở.'),
      b('得', 'de', '(bổ ngữ mức độ)', 'Sau động từ, trước lời đánh giá: làm thế nào.', '他跑得很快。', 'Anh ấy chạy nhanh.'),
      b('地', 'de', '(trạng từ)', 'Sau tính từ, trước động từ: làm một cách…', '他慢慢地走。', 'Anh ấy đi chầm chậm.'),
    ],
  },
  {
    id: 'end',
    titleVi: 'Cuối câu: hỏi, gợi ý',
    noteVi: 'Đặt ở cuối câu để đổi giọng điệu.',
    words: [
      b('吗', 'ma', 'không? à?', 'Biến câu kể thành câu hỏi có/không.', '你忙吗？', 'Bạn có bận không?'),
      b('呢', 'ne', 'còn… thì sao?', 'Hỏi lại, hoặc nhấn mạnh.', '我很好，你呢？', 'Tôi khỏe, còn bạn?'),
      b('吧', 'ba', 'nhé; chắc là', 'Gợi ý, hoặc đoán.', '我们走吧。', 'Chúng ta đi thôi.'),
    ],
  },
  {
    id: 'prepositions',
    titleVi: 'Giới từ: với ai, từ đâu, cho ai',
    noteVi: 'Cụm giới từ đứng trước động từ, không đứng cuối câu như tiếng Việt: 我跟朋友去 = tôi đi với bạn.',
    words: [
      b('和', 'hé', 'và; với', 'Nối hai danh từ.', '我和他是朋友。', 'Tôi và anh ấy là bạn.'),
      b('跟', 'gēn', 'với, cùng', 'Làm cùng ai: đứng trước động từ.', '我跟妈妈去超市。', 'Tôi đi siêu thị với mẹ.'),
      b('给', 'gěi', 'cho; đưa', 'Làm gì cho ai: đứng trước động từ.', '我给你打电话。', 'Tôi gọi điện cho bạn.'),
      b('从', 'cóng', 'từ', 'Điểm bắt đầu (nơi, lúc).', '我从越南来。', 'Tôi đến từ Việt Nam.'),
      b('到', 'dào', 'đến', 'Điểm kết thúc; hoặc động từ “đến”.', '我从八点工作到五点。', 'Tôi làm việc từ tám giờ đến năm giờ.'),
      b('对', 'duì', 'đối với', 'Thái độ, tác động lên ai.', '他对我很好。', 'Anh ấy đối với tôi rất tốt.'),
      b('比', 'bǐ', 'so với, hơn', 'A 比 B + tính từ: A hơn B.', '他比我高。', 'Anh ấy cao hơn tôi.'),
      b('把', 'bǎ', '(đưa tân ngữ lên trước)', 'Làm gì với vật đó và kết quả ra sao.', '请把门关上。', 'Làm ơn đóng cửa lại.'),
      b('被', 'bèi', 'bị', 'Câu bị động.', '我的手机被偷了。', 'Điện thoại của tôi bị lấy cắp rồi.'),
    ],
  },
  {
    id: 'modal',
    titleVi: 'Muốn, cần, biết, có thể',
    noteVi: 'Đứng trước động từ chính.',
    words: [
      b('想', 'xiǎng', 'muốn', 'Mong muốn (nhẹ).', '我想喝水。', 'Tôi muốn uống nước.'),
      b('要', 'yào', 'muốn; cần; sẽ', 'Muốn chắc chắn, phải, hoặc sắp.', '我要去银行。', 'Tôi cần đi ngân hàng.'),
      b('会', 'huì', 'biết; sẽ', 'Kỹ năng học được, hoặc dự đoán.', '我会说中文。', 'Tôi biết nói tiếng Trung.'),
      b('能', 'néng', 'có thể', 'Có khả năng hoặc được phép.', '你能帮我吗？', 'Bạn có thể giúp tôi không?'),
      b('可以', 'kě yǐ', 'có thể, được phép', 'Xin phép hoặc cho phép.', '我可以坐这里吗？', 'Tôi ngồi đây được không?'),
    ],
  },
  {
    id: 'joins',
    titleVi: 'Nối hai vế câu',
    noteVi: 'Để viết câu dài: nguyên nhân, đối lập, điều kiện, lựa chọn.',
    words: [
      b('因为', 'yīn wèi', 'bởi vì', 'Đi với 所以: 因为…所以….', '因为下雨，我不去了。', 'Vì trời mưa nên tôi không đi nữa.'),
      b('所以', 'suǒ yǐ', 'cho nên', 'Mở đầu vế kết quả.', '我很累，所以想睡觉。', 'Tôi mệt nên muốn ngủ.'),
      b('但是', 'dàn shì', 'nhưng', 'Mở đầu vế trái ngược.', '我想去，但是没有时间。', 'Tôi muốn đi nhưng không có thời gian.'),
      b('如果', 'rú guǒ', 'nếu', 'Đi với 就 ở vế sau.', '如果你忙，我就自己去。', 'Nếu bạn bận thì tôi tự đi.'),
      b('还是', 'hái shi', 'hay (là)', 'Hỏi lựa chọn giữa hai thứ.', '你喝茶还是喝咖啡？', 'Bạn uống trà hay cà phê?'),
      b('然后', 'rán hòu', 'sau đó', 'Nối các bước theo thứ tự.', '我先吃饭，然后去学校。', 'Tôi ăn cơm trước, sau đó đến trường.'),
    ],
  },
];
