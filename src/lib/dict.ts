// Small offline Chinese → Vietnamese word list written for Tiên Văn.
// Lines are "term|pinyin|meaning". A leading * marks cultivation terms that segmentation keeps together.
// It is a starter list, not a full dictionary: unknown words fall back to Hán Việt and pinyin,
// and contextual meanings come from Claude when a key is configured.

const RAW = `
*修炼|xiūliàn|tu luyện
*修仙|xiūxiān|tu tiên
*修士|xiūshì|tu sĩ, người tu luyện
*修为|xiūwéi|tu vi, mức độ tu luyện
*灵石|língshí|linh thạch, đá chứa linh khí (cũng dùng như tiền)
*灵气|língqì|linh khí
*灵力|línglì|linh lực
*灵根|línggēn|linh căn, tư chất tu luyện
*灵兽|língshòu|linh thú
*灵药|língyào|linh dược
*灵丹|língdān|linh đan
*丹药|dānyào|đan dược
*丹田|dāntián|đan điền
*炼丹|liàndān|luyện đan
*炼器|liànqì|luyện khí (rèn pháp bảo)
*炼气|liànqì|Luyện Khí (cảnh giới đầu)
*练气|liànqì|Luyện Khí (cảnh giới đầu)
*筑基|zhùjī|Trúc Cơ (cảnh giới)
*金丹|jīndān|Kim Đan (cảnh giới)
*结丹|jiédān|kết đan
*元婴|yuányīng|Nguyên Anh (cảnh giới)
*化神|huàshén|Hóa Thần (cảnh giới)
*渡劫|dùjié|Độ Kiếp
*大乘|dàchéng|Đại Thừa (cảnh giới)
*飞升|fēishēng|phi thăng
*天劫|tiānjié|thiên kiếp
*雷劫|léijié|lôi kiếp
*境界|jìngjiè|cảnh giới
*突破|tūpò|đột phá
*闭关|bìguān|bế quan
*出关|chūguān|xuất quan
*打坐|dǎzuò|ngồi thiền, đả tọa
*功法|gōngfǎ|công pháp
*心法|xīnfǎ|tâm pháp
*法宝|fǎbǎo|pháp bảo
*法器|fǎqì|pháp khí
*法术|fǎshù|pháp thuật
*神识|shénshí|thần thức
*真气|zhēnqì|chân khí
*真元|zhēnyuán|chân nguyên
*经脉|jīngmài|kinh mạch
*宗门|zōngmén|tông môn
*门派|ménpài|môn phái
*掌门|zhǎngmén|chưởng môn
*长老|zhǎnglǎo|trưởng lão
*师父|shīfu|sư phụ
*师尊|shīzūn|sư tôn
*师兄|shīxiōng|sư huynh
*师姐|shījiě|sư tỷ
*师弟|shīdì|sư đệ
*师妹|shīmèi|sư muội
*弟子|dìzǐ|đệ tử
*外门|wàimén|ngoại môn
*内门|nèimén|nội môn
*飞剑|fēijiàn|phi kiếm
*御剑|yùjiàn|ngự kiếm
*剑修|jiànxiū|kiếm tu
*妖兽|yāoshòu|yêu thú
*魔修|móxiū|ma tu
*魔道|módào|ma đạo
*正道|zhèngdào|chính đạo
*仙人|xiānrén|tiên nhân
*仙界|xiānjiè|tiên giới
*凡人|fánrén|phàm nhân
*秘境|mìjìng|bí cảnh
*洞府|dòngfǔ|động phủ
*储物袋|chǔwùdài|túi trữ vật
*天地|tiāndì|trời đất
*山洞|shāndòng|hang núi, sơn động
*后山|hòushān|hậu sơn, núi phía sau
*道友|dàoyǒu|đạo hữu
*前辈|qiánbèi|tiền bối
*晚辈|wǎnbèi|vãn bối
*天才|tiāncái|thiên tài
*功德|gōngdé|công đức
*因果|yīnguǒ|nhân quả
*总有一天|zǒng yǒu yī tiān|rồi sẽ có một ngày
他|tā|anh ấy, hắn, ông ấy
她|tā|cô ấy, nàng
它|tā|nó
我|wǒ|tôi, ta
你|nǐ|bạn, ngươi
您|nín|ngài (kính trọng)
我们|wǒmen|chúng tôi, chúng ta
你们|nǐmen|các bạn, các ngươi
他们|tāmen|họ, bọn họ
自己|zìjǐ|bản thân, tự mình
的|de|(trợ từ sở hữu/định ngữ) của
了|le|(trợ từ) rồi, đã
着|zhe|(trợ từ) đang, ...lấy
过|guò|(trợ từ) đã từng; vượt qua
在|zài|ở, tại; đang
是|shì|là
有|yǒu|có
没有|méiyǒu|không có; chưa
没|méi|chưa, không
不|bù|không
也|yě|cũng
都|dōu|đều
就|jiù|thì, liền, đã (sớm)
还|hái|còn, vẫn
又|yòu|lại
才|cái|mới
已经|yǐjīng|đã
把|bǎ|(giới từ) đem, lấy (đưa tân ngữ lên trước)
被|bèi|bị, được (câu bị động)
给|gěi|cho
对|duì|đối với; đúng
从|cóng|từ
向|xiàng|hướng về
和|hé|và
与|yǔ|và, với
但|dàn|nhưng
但是|dànshì|nhưng mà
因为|yīnwèi|bởi vì
所以|suǒyǐ|cho nên
如果|rúguǒ|nếu
只要|zhǐyào|chỉ cần
虽然|suīrán|tuy rằng
然后|ránhòu|sau đó
于是|yúshì|thế là
里|lǐ|trong
上|shàng|trên
下|xià|dưới
中|zhōng|trong, giữa
前|qián|trước
后|hòu|sau
说|shuō|nói
想|xiǎng|nghĩ, muốn
看|kàn|nhìn, xem
听|tīng|nghe
走|zǒu|đi
来|lái|đến
去|qù|đi
到|dào|đến, tới
出发|chūfā|xuất phát, lên đường
回|huí|về
放|fàng|đặt, để
拿|ná|cầm, lấy
用|yòng|dùng
做|zuò|làm
能|néng|có thể
会|huì|biết, sẽ
要|yào|muốn, phải, sẽ
可以|kěyǐ|có thể
一定|yīdìng|nhất định
知道|zhīdào|biết
觉得|juéde|cảm thấy
发现|fāxiàn|phát hiện
开始|kāishǐ|bắt đầu
继续|jìxù|tiếp tục
坚持|jiānchí|kiên trì
吸收|xīshōu|hấp thu
发出|fāchū|phát ra
出现|chūxiàn|xuất hiện
离开|líkāi|rời đi
回来|huílái|trở về
起来|qǐlái|đứng dậy; (bổ ngữ) lên
眼睛|yǎnjing|mắt
心里|xīnli|trong lòng
身体|shēntǐ|cơ thể
声音|shēngyīn|âm thanh, giọng
时候|shíhou|lúc, khi
今天|jīntiān|hôm nay
明天|míngtiān|ngày mai
每天|měitiān|mỗi ngày
现在|xiànzài|bây giờ
突然|tūrán|đột nhiên
立刻|lìkè|lập tức
已|yǐ|đã
天|tiān|trời; ngày
山|shān|núi
水|shuǐ|nước
火|huǒ|lửa
风|fēng|gió
雷|léi|sấm sét
云|yún|mây
雾|wù|sương mù
光|guāng|ánh sáng
剑|jiàn|kiếm
刀|dāo|đao
人|rén|người
老人|lǎorén|ông lão
少年|shàonián|thiếu niên
少女|shàonǚ|thiếu nữ
男子|nánzǐ|nam tử, người đàn ông
女子|nǚzǐ|nữ tử, người phụ nữ
大|dà|lớn
小|xiǎo|nhỏ
好|hǎo|tốt
很|hěn|rất
太|tài|quá
最|zuì|nhất
非常|fēicháng|vô cùng
得|de|(trợ từ bổ ngữ) … đến mức, … được
地|de|(trợ từ trạng ngữ) một cách …
之|zhī|(văn cổ) của; nó, việc ấy
曰|yuē|(văn cổ) nói rằng
乃|nǎi|(văn cổ) bèn; chính là
其|qí|của nó, của họ; điều đó
者|zhě|người, kẻ (… người mà)
便|biàn|bèn, liền
将|jiāng|sẽ; đem (= 把)
而|ér|mà, và, nhưng
以|yǐ|dùng, lấy; để
于|yú|ở, tại; với; hơn
只见|zhǐjiàn|chỉ thấy, liền thấy
心中|xīnzhōng|trong lòng
闻|wén|nghe
言|yán|lời nói; nói
却|què|lại, nhưng mà
个|gè|cái, con, người (lượng từ chung)
们|men|(hậu tố số nhiều) các, chúng
若|ruò|nếu; như
则|zé|thì
此|cǐ|này, đây
彼|bǐ|kia, người kia
汝|rǔ|(văn cổ) ngươi
吾|wú|(văn cổ) ta, tôi
尔|ěr|(văn cổ) ngươi; như thế
矣|yǐ|(văn cổ, cuối câu) rồi
乎|hū|(văn cổ) chăng?; ở
焉|yān|(văn cổ) ở đó; sao?
兮|xī|(văn cổ, trong thơ) hề (trợ từ ngân)
遂|suì|bèn, rồi thì
皆|jiē|đều
甚|shèn|rất; cái gì
亦|yì|cũng
所|suǒ|nơi; cái mà (所 + động từ)
为|wéi|làm, là; vì
令|lìng|khiến, ra lệnh
使|shǐ|khiến, sai khiến
叫|jiào|gọi; bảo, khiến
让|ràng|để, cho, bảo
自|zì|tự; từ
一个|yīgè|một (cái, người)
只|zhǐ|chỉ
再|zài|lại, nữa
正|zhèng|đang; đúng
无|wú|không có
未|wèi|chưa
大喜|dàxǐ|mừng lớn, vô cùng vui mừng
闻言|wényán|nghe vậy, nghe nói thế
就是|jiùshì|chính là
一看|yīkàn|nhìn một cái
一位|yīwèi|một vị
一声|yīshēng|một tiếng
老者|lǎozhě|ông lão
淡淡道|dàndàndào|nhàn nhạt nói
拜|bài|bái, lạy
时辰|shíchen|canh giờ (2 tiếng)
站|zhàn|đứng
心想|xīnxiǎng|nghĩ thầm
一|yī|một
两|liǎng|hai
三|sān|ba
年|nián|năm
里面|lǐmiàn|bên trong
外面|wàimiàn|bên ngoài
这|zhè|này, đây
那|nà|kia, đó
这个|zhège|cái này
那个|nàge|cái kia
什么|shénme|cái gì
怎么|zěnme|thế nào, sao
为什么|wèishénme|tại sao
哪里|nǎlǐ|ở đâu
谁|shéi|ai
吗|ma|(trợ từ nghi vấn) không?
呢|ne|(trợ từ) thì sao, nhỉ
吧|ba|(trợ từ) nhé, đi
啊|a|(trợ từ cảm thán) à, a
道|dào|nói; đạo
笑|xiào|cười
冷笑|lěngxiào|cười lạnh
点头|diǎntóu|gật đầu
摇头|yáotóu|lắc đầu
淡淡|dàndàn|nhàn nhạt
蓝光|lánguāng|ánh sáng xanh lam
`;

export interface DictEntry {
  term: string;
  pinyin: string;
  vi: string;
  cultivation: boolean;
}

export const OFFLINE_DICT: Map<string, DictEntry> = new Map(
  RAW.trim()
    .split('\n')
    .map((line) => {
      const cultivation = line.startsWith('*');
      const [term, pinyin, vi] = line.replace(/^\*/, '').split('|');
      return [term, { term, pinyin, vi, cultivation }] as const;
    }),
);

/** Multi-character cultivation terms that local segmentation keeps together. */
export const CULTIVATION_TERMS: string[] = [...OFFLINE_DICT.values()].filter((e) => e.cultivation && e.term.length > 1).map((e) => e.term);
