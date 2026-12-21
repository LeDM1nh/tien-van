// Finds likely proper names in a chapter (people, places, sects) so they stay one unit and get a
// Hán Việt name instead of a word-by-word meaning: 林风 → Lâm Phong, 青云宗 → Thanh Vân Tông.
// Heuristics only: a Chinese surname or a place/sect suffix, the string is not an ordinary
// dictionary word, and it repeats in the chapter (or comes right before a title such as 长老).

export type NameKind = 'person' | 'place';

const SURNAMES_1 = new Set(
  '王李张刘陈杨黄赵吴周徐孙马朱胡郭何高林罗郑梁谢宋唐许韩冯邓曹彭曾萧田董袁潘于蒋蔡余杜叶程苏魏吕丁任沈姚卢姜崔钟谭陆汪范金石廖贾夏韦付方白邹孟熊秦邱江尹薛闫段雷侯龙史陶黎贺顾毛郝龚邵万钱严覃武戴莫孔向汤常温康施文牛樊葛邢安齐易乔伍庞颜倪庄聂章鲁岳翟殷詹申欧耿关兰焦俞左柳甘祝包宁尚符舒阮柯纪梅童凌毕单季裴霍涂成苗谷盛曲翁冉骆蓝路游辛靳管柴蒙鲍华喻祁蒲房滕屈饶解牟艾尤阳时穆农司卓古吉缪简车项连芦麦褚娄窦戚岑景党宫费卜冷晏席卫米柏宗瞿桂全佟应臧闵苟邬边卞姬师仇栾隋商刁沙荣巫寇桑郎甄丛仲虞敖巩明佘池查麻苑迟邝萧楚洛慕凤云风'.split(''),
);
const SURNAMES_2 = ['欧阳', '司马', '诸葛', '上官', '慕容', '东方', '南宫', '令狐', '独孤', '皇甫', '公孙', '轩辕', '西门', '夏侯', '长孙', '尉迟', '宇文', '司徒', '端木', '百里', '呼延', '钟离', '闻人', '赫连'];
const PLACE_SUFFIX = new Set('宗派门山峰城谷殿阁宫岛府国州楼寺观院堂岭崖庄镇村湖海'.split(''));
const TITLES = ['长老', '师兄', '师姐', '师弟', '师妹', '师父', '师尊', '真人', '道长', '仙子', '公子', '姑娘', '前辈', '老祖', '掌门', '宗主', '道友', '大师', '少爷', '小姐', '将军', '先生', '夫人', '大人', '老爷', '兄', '道'];
/** Characters that end a name: grammar words and very common verbs. */
const STOP = new Set('了的在是就也都把被着过和与给对从向又还不没说道笑看听见想要会能这那一个们已便却而之其所此我你他她它们有无为以于将让叫使到来去上下中里外前后大小多少再才很太最更只'.split(''));

interface WordSet {
  has(w: string): boolean;
  hasCommon?(w: string): boolean;
}

const isHan = (c: string) => /\p{Script=Han}/u.test(c);

function count(text: string, s: string): number {
  let n = 0;
  for (let i = text.indexOf(s); i >= 0; i = text.indexOf(s, i + s.length)) n++;
  return n;
}

export function detectNames(text: string, dict: WordSet | null, known: Iterable<string> = []): Map<string, NameKind> {
  const knownSet = new Set(known);
  const common = (w: string) => (dict ? (dict.hasCommon ?? dict.has)(w) : false);
  const out = new Map<string, NameKind>();
  const cands = new Map<string, NameKind>();

  for (let i = 0; i < text.length; i++) {
    const two = text.slice(i, i + 2);
    const sLen = SURNAMES_2.includes(two) ? 2 : SURNAMES_1.has(text[i]) ? 1 : 0;
    if (sLen && (i === 0 || !isHan(text[i - 1]) || STOP.has(text[i - 1]))) {
      for (const g of [2, 1]) {
        const given = text.slice(i + sLen, i + sLen + g);
        if ([...given].length !== g || ![...given].every((c) => isHan(c) && !STOP.has(c))) continue;
        const name = text.slice(i, i + sLen + g);
        if (common(name) || common(given) && g === 2) continue;
        cands.set(name, 'person');
      }
    }
    // Place and sect names: 1–3 characters + a suffix (青云宗, 落霞峰, 天剑门).
    if (PLACE_SUFFIX.has(text[i])) {
      for (const len of [3, 2, 1]) {
        if (i - len < 0) continue;
        const pre = text.slice(i - len, i);
        if (![...pre].every((c) => isHan(c) && !STOP.has(c))) continue;
        const name = pre + text[i];
        if (common(name)) continue;
        cands.set(name, 'place');
      }
    }
  }

  // A surname (+ one given-name character) right before a title is a name: 张长老 → 张, 林风师兄 → 林风.
  const titledNames = new Set<string>();
  for (const t of TITLES) {
    if (t.length < 2) continue;
    for (let i = text.indexOf(t); i >= 0; i = text.indexOf(t, i + t.length)) {
      for (const len of [3, 2, 1]) {
        if (i - len < 0) continue;
        const name = text.slice(i - len, i);
        const sur = SURNAMES_2.includes(name.slice(0, 2)) ? 2 : SURNAMES_1.has(name[0]) ? 1 : 0;
        // A lone surname (张 in 张长老) is also a common word in the dictionary; before a title it is still a name.
        if (!sur || ![...name].every((c) => isHan(c) && !STOP.has(c)) || (len > sur && common(name))) continue;
        if (len - sur > 2) continue;
        if (i - len > 0 && isHan(text[i - len - 1]) && !STOP.has(text[i - len - 1])) continue;
        titledNames.add(name);
        cands.set(name, 'person');
        break;
      }
    }
  }

  // Keep candidates that repeat, or that come right before a title (林风师兄, 张长老).
  const accepted: [string, NameKind, number][] = [];
  for (const [name, kind] of cands) {
    if (knownSet.has(name)) continue;
    const n = count(text, name);
    const titled = titledNames.has(name);
    if (n >= 2 || titled) accepted.push([name, kind, n]);
  }
  // Prefer the longest form: drop 林风 if 林风云 is accepted and as frequent, and drop 云宗 inside 青云宗.
  for (const [name, kind, n] of accepted) {
    const longer = accepted.some(([o, , m]) => o !== name && o.includes(name) && m >= n);
    if (!longer) out.set(name, kind);
  }
  return out;
}
