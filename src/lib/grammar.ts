// Rule-based grammar notes for common Mandarin patterns, written for Vietnamese learners.
// Works offline on the segmented sentence. The notes describe the usual reading; a few words
// (过, 着, 得) have other uses, and the notes say so rather than guess.
import type { Token } from './segment';

export interface GrammarNote {
  id: string;
  titleVi: string;
  bodyVi: string;
  /** Sentence-relative ranges to highlight. */
  ranges: [number, number][];
}

const PUNCT_OR_END = (t: Token | undefined) => !t || !t.word;
const LOCATIVES = new Set(['里', '上', '中', '内', '外', '下', '前', '后', '旁', '边', '里面', '上面', '外面', '下面', '中间', '旁边']);
const PREP_PLACE = new Set(['在', '从', '到', '往', '于', '向', '自', '正在']);
const DIRECTIONAL = /(起来|出来|进来|回来|过来|过去|下来|下去|上来|上去|出去|进去|回去|开来)$/;
const POTENTIAL = /^\p{Script=Han}(得|不)(了|到|动|起|住|开|完|见|懂|出|下|上|来|去|成|过)$/u;
const CLASSICAL: Record<string, string> = {
  曰: '曰 = nói rằng',
  之: '之 = của (A之B = B của A) hoặc "nó"',
  乃: '乃 = bèn; chính là',
  其: '其 = của nó/của họ',
  者: '者 = người/kẻ (… 者 = người mà …)',
  矣: '矣 (cuối câu) = rồi',
  乎: '乎 (cuối câu) = chăng?',
  焉: '焉 = ở đó; sao?',
  吾: '吾 = ta',
  汝: '汝 = ngươi',
  遂: '遂 = bèn, rồi thì',
  亦: '亦 = cũng',
  皆: '皆 = đều',
};

export function grammarNotes(sentence: string, tokens: Token[]): GrammarNote[] {
  const words = tokens.filter((t) => t.word);
  const notes: GrammarNote[] = [];
  const add = (n: GrammarNote) => {
    if (!notes.some((x) => x.id === n.id)) notes.push(n);
  };
  const idx = (pred: (t: Token, i: number) => boolean, from = 0) => {
    for (let i = from; i < tokens.length; i++) if (tokens[i].word && pred(tokens[i], i)) return i;
    return -1;
  };
  const r = (t: Token): [number, number] => [t.start, t.end];
  const is = (...texts: string[]) => (t: Token) => texts.includes(t.text);
  const prevWord = (i: number) => (i > 0 && tokens[i - 1].word ? tokens[i - 1] : undefined);

  // 还没 … 就 …
  const haimei = idx((t, i) => t.text === '还没' || t.text === '还没有' || (t.text === '还' && /^没/.test(tokens[i + 1]?.text ?? '')));
  if (haimei >= 0) {
    const jiu = idx(is('就', '便'), haimei + 1);
    const ranges: [number, number][] = [[tokens[haimei].start, tokens[haimei].text === '还' ? tokens[haimei + 1].start + 1 : tokens[haimei].end]];
    if (jiu >= 0) ranges.push(r(tokens[jiu]));
    add({
      id: 'haimei-jiu',
      titleVi: jiu >= 0 ? '还没 … 就 … : chưa … thì đã …' : '还没 : vẫn chưa',
      bodyVi:
        jiu >= 0
          ? 'Việc sau xảy ra sớm, khi việc trước còn chưa xong. 天还没亮，他就出发了 = Trời còn chưa sáng, hắn đã lên đường.'
          : '还 (vẫn) + 没 (chưa): một việc đến giờ vẫn chưa xảy ra.',
      ranges,
    });
  }

  // 一 … 就 …
  const yi = idx((t, i) => t.text === '一' && !!tokens[i + 1]?.word && !/^[个只条位些次天年点种件片声]/.test(tokens[i + 1].text));
  if (yi >= 0) {
    const jiu = idx(is('就', '便'), yi + 2);
    if (jiu >= 0) add({ id: 'yi-jiu', titleVi: '一 … 就 … : vừa … là …', bodyVi: 'Việc sau xảy ra ngay khi việc trước vừa xảy ra. 他一到就走 = Hắn vừa đến là đi ngay.', ranges: [r(tokens[yi]), r(tokens[jiu])] });
  }

  // 越 … 越 …
  const yue = words.filter((t) => t.text === '越');
  if (yue.length >= 2) add({ id: 'yue-yue', titleVi: '越 … 越 … : càng … càng …', bodyVi: '越来越 + tính từ = ngày càng … (越来越强 = ngày càng mạnh).', ranges: yue.map(r) });
  const ylyl = words.find((t) => t.text === '越来越');
  if (ylyl) add({ id: 'yue-yue', titleVi: '越来越 : ngày càng …', bodyVi: '越来越 + tính từ = ngày càng … (越来越强 = ngày càng mạnh).', ranges: [r(ylyl)] });

  // Paired connectives.
  const pairs: { id: string; a: string[]; b: string[]; title: string; body: string }[] = [
    { id: 'budan', a: ['不但', '不仅', '不只'], b: ['而且', '还', '也', '更'], title: '不但 … 而且 … : không những … mà còn …', body: 'Nêu một điều rồi thêm một điều mạnh hơn.' },
    { id: 'suiran', a: ['虽然', '虽', '尽管'], b: ['但是', '但', '可是', '却', '然而', '不过'], title: '虽然 … 但是 … : tuy … nhưng …', body: 'Tiếng Trung thường dùng cả hai vế; tiếng Việt có thể bỏ "tuy".' },
    { id: 'yinwei', a: ['因为', '因'], b: ['所以', '因此', '故'], title: '因为 … 所以 … : vì … nên …', body: 'Nguyên nhân đứng trước, kết quả đứng sau.' },
    { id: 'ruguo', a: ['如果', '若是', '要是', '假如', '倘若', '若', '如'], b: ['就', '便', '则', '那么'], title: '如果 … 就 … : nếu … thì …', body: 'Câu điều kiện. Văn cổ hay dùng 若 … 则 ….' },
    { id: 'lian', a: ['连'], b: ['都', '也'], title: '连 … 都/也 … : ngay cả … cũng …', body: 'Nhấn mạnh một trường hợp bất ngờ: 连他都不知道 = Ngay cả hắn cũng không biết.' },
    { id: 'zhiyao', a: ['只要'], b: ['就', '便'], title: '只要 … 就 … : chỉ cần … là …', body: 'Điều kiện đủ.' },
    { id: 'zhiyou', a: ['只有'], b: ['才'], title: '只有 … 才 … : chỉ có … mới …', body: 'Điều kiện duy nhất.' },
    { id: 'chule', a: ['除了'], b: ['以外', '之外', '外', '还', '也', '都'], title: '除了 … (以外) : ngoài … ra', body: 'Với 还/也: ngoài … ra còn …; với 都: trừ … ra thì đều ….' },
  ];
  for (const p of pairs) {
    const a = idx(is(...p.a));
    if (a < 0) continue;
    const b = idx(is(...p.b), a + 1);
    if (b < 0 && p.a.some((x) => x.length === 1)) continue; // single-character openers need the pair
    add({ id: p.id, titleVi: p.title, bodyVi: p.body, ranges: b >= 0 ? [r(tokens[a]), r(tokens[b])] : [r(tokens[a])] });
  }

  // 把 / 将 (disposal) and 被 (passive).
  const ba = idx((t, i) => (t.text === '把' || (t.text === '将' && !!tokens[i + 2]?.word)) && !!tokens[i + 1]?.word && i > 0);
  if (ba >= 0) {
    add({
      id: 'ba',
      titleVi: `Câu chữ ${tokens[ba].text}: ${tokens[ba].text} + tân ngữ + động từ`,
      bodyVi: `${tokens[ba].text} đưa tân ngữ lên trước động từ để nói người ta xử lý nó thế nào; dịch là "đem/lấy … (làm gì)". 他把灵石放在玉台上 = Hắn đem linh thạch đặt lên đài ngọc.`,
      ranges: [r(tokens[ba]), r(tokens[ba + 1])],
    });
  }
  const bei = idx(is('被'));
  if (bei >= 0) {
    add({
      id: 'bei',
      titleVi: 'Câu bị động với 被',
      bodyVi: 'A 被 (B) + động từ = A bị (B) làm gì. Người làm (B) có thể bị lược. Thường mang nghĩa không may: 他被打伤了 = Hắn bị đánh bị thương.',
      ranges: [r(tokens[bei])],
    });
  }

  // 是 … 的
  const shi = idx(is('是'));
  if (shi >= 0) {
    const de = tokens.findIndex((t, i) => i > shi + 1 && t.text === '的' && PUNCT_OR_END(tokens[i + 1]));
    if (de >= 0) add({ id: 'shi-de', titleVi: '是 … 的 : nhấn mạnh', bodyVi: 'Nhấn mạnh thời gian, nơi chốn, cách thức hay người làm của một việc đã xảy ra: 他是昨天来的 = Hắn đến (là) hôm qua.', ranges: [r(tokens[shi]), r(tokens[de])] });
  }

  // Aspect particles.
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (!t.word || !prevWord(i)) continue;
    if (t.text === '了') {
      const final = PUNCT_OR_END(tokens[i + 1]);
      add({
        id: final ? 'le-final' : 'le-verb',
        titleVi: final ? '了 cuối câu: "rồi"' : '了 sau động từ: hành động đã xong',
        bodyVi: final
          ? 'Báo một thay đổi hay một việc đã xảy ra: 天黑了 = Trời tối rồi. Nếu trước có 快/要/就要 thì là "sắp … rồi".'
          : 'Động từ + 了 = đã làm xong: 拜了师父 = đã bái sư phụ. Tiếng Việt dùng "đã", "xong", hoặc không cần dịch.',
        ranges: [r(t)],
      });
    } else if (t.text === '过') {
      add({ id: 'guo', titleVi: '过 sau động từ: "đã từng"', bodyVi: 'Động từ + 过 = đã từng làm (trải nghiệm): 去过 = đã từng đi. Nếu 过 là động từ chính thì nghĩa là "qua, vượt qua".', ranges: [r(t)] });
    } else if (t.text === '着') {
      add({ id: 'zhe', titleVi: '着 sau động từ: trạng thái kéo dài', bodyVi: 'Động từ + 着 = đang …, … sẵn: 坐着 = đang ngồi, 拿着剑 = cầm kiếm. (睡着 đọc shuìzháo = ngủ thiếp đi.)', ranges: [r(t)] });
    } else if (t.text === '得' && !PUNCT_OR_END(tokens[i + 1])) {
      add({ id: 'de-complement', titleVi: 'Động từ + 得 + bổ ngữ', bodyVi: 'Mô tả kết quả hay mức độ của hành động: 跑得很快 = chạy rất nhanh; 高兴得跳起来 = vui đến mức nhảy lên. (得 đọc dé = "được", děi = "phải".)', ranges: [r(t)] });
    } else if (t.text === '地' && t.pinyin === 'de' && !PUNCT_OR_END(tokens[i + 1])) {
      add({ id: 'de-adverbial', titleVi: '… 地 + động từ : "một cách …"', bodyVi: 'Biến từ đứng trước thành trạng ngữ: 慢慢地走 = chậm rãi bước đi.', ranges: [r(t)] });
    }
  }

  // 的 joins a modifier to its noun: Vietnamese reverses the order.
  const de = idx((t, i) => t.text === '的' && !PUNCT_OR_END(tokens[i + 1]) && i > 0);
  if (de >= 0) {
    add({
      id: 'de',
      titleVi: 'A 的 B : đọc ngược lại là "B (của) A"',
      bodyVi: '的 nối phần bổ nghĩa với danh từ. Tiếng Trung để phần bổ nghĩa trước, tiếng Việt để sau: 师父的剑 = kiếm của sư phụ; 很大的山 = ngọn núi rất lớn.',
      ranges: [r(tokens[de])],
    });
  }

  // 在 + place + 里/上 … : locative words come after the noun.
  for (let i = 0; i < tokens.length; i++) {
    if (!tokens[i].word || !LOCATIVES.has(tokens[i].text) || !prevWord(i)) continue;
    const back = tokens.slice(Math.max(0, i - 4), i).findIndex((t) => PREP_PLACE.has(t.text));
    if (back < 0) continue;
    const prep = tokens[Math.max(0, i - 4) + back];
    add({
      id: 'locative',
      titleVi: `${prep.text} + nơi chốn + ${tokens[i].text} : từ chỉ vị trí đứng sau`,
      bodyVi: `Tiếng Trung đặt từ chỉ vị trí (${tokens[i].text}: trong/trên/…) sau danh từ, tiếng Việt đặt trước: 在山洞里 = ở trong hang núi. Cụm "${prep.text} …" thường đứng trước động từ, còn tiếng Việt hay nói sau: 他在山洞里修炼 = Hắn tu luyện trong hang núi.`,
      ranges: [r(prep), r(tokens[i])],
    });
    break;
  }
  const zhengzai = idx((t, i) => t.text === '正在' || (t.text === '正' && tokens[i + 1]?.text === '在'));
  if (zhengzai >= 0) add({ id: 'zhengzai', titleVi: '正在 + động từ : đang …', bodyVi: 'Hành động đang diễn ra: 他正在修炼 = Hắn đang tu luyện.', ranges: [r(tokens[zhengzai])] });

  // 快/要 … 了 : about to.
  const kuai = idx(is('快要', '就要', '快', '要'));
  if (kuai >= 0 && tokens.some((t, i) => i > kuai + 1 && t.text === '了' && PUNCT_OR_END(tokens[i + 1]))) {
    add({ id: 'yao-le', titleVi: '(快)要 … 了 : sắp … rồi', bodyVi: 'Việc sắp xảy ra: 天快要亮了 = Trời sắp sáng rồi.', ranges: [r(tokens[kuai])] });
  }

  // Comparison with 比.
  const bi = idx((t, i) => t.text === '比' && i > 0 && !!tokens[i + 1]?.word);
  if (bi >= 0) add({ id: 'bi', titleVi: 'A 比 B + tính từ : A … hơn B', bodyVi: '他比我强 = Hắn mạnh hơn tôi. Tính từ đứng cuối, còn tiếng Việt đặt "hơn B" sau tính từ.', ranges: [r(tokens[bi])] });

  // Complements carried inside one word.
  const pot = words.find((t) => POTENTIAL.test(t.text));
  if (pot) {
    const neg = pot.text[1] === '不';
    add({ id: 'potential', titleVi: `${pot.text} : bổ ngữ khả năng`, bodyVi: `Động từ + ${neg ? '不' : '得'} + kết quả = ${neg ? 'không thể' : 'có thể'} làm được: 看得见 = nhìn thấy được, 走不动 = không đi nổi.`, ranges: [r(pot)] });
  }
  const dir = tokens.find(
    (t, i) => t.word && ((t.text.length > 2 && DIRECTIONAL.test(t.text)) || (/^(起来|出来|进来|回来|过来|下来|下去|上来|出去|进去|回去)$/.test(t.text) && !!prevWord(i))),
  );
  if (dir) add({ id: 'directional', titleVi: 'Bổ ngữ xu hướng (来/去/起来/出来 …)', bodyVi: 'Đặt sau động từ để chỉ hướng của hành động: 站起来 = đứng dậy, 走出去 = đi ra ngoài, 飞过来 = bay tới. 起来 còn có nghĩa "bắt đầu": 笑起来 = bật cười.', ranges: [r(dir)] });

  // Questions.
  const last = words[words.length - 1];
  if (last && (last.text === '吗' || last.text === '么')) add({ id: 'ma', titleVi: '… 吗 ? : câu hỏi có/không', bodyVi: 'Thêm 吗 vào cuối câu kể để thành câu hỏi: 你去吗 = Bạn đi không?', ranges: [r(last)] });
  const VBUV = { id: 'vbuv', bodyVi: 'Động từ/tính từ + 不 + chính nó = có … không?: 去不去 = có đi không?, 好不好 = có được không?' };
  const vbuvTok = words.find((t) => /^(\p{Script=Han}{1,2})不\1$/u.test(t.text));
  if (vbuvTok) add({ ...VBUV, titleVi: `${vbuvTok.text} : câu hỏi chính phản`, ranges: [r(vbuvTok)] });
  for (let i = 1; i < tokens.length; i++) {
    const t = tokens[i];
    const prev = prevWord(i);
    if (prev && t.text === `不${prev.text}`) add({ ...VBUV, titleVi: `${prev.text}${t.text} : câu hỏi chính phản`, ranges: [[prev.start, t.end]] });
  }
  for (let i = 1; i + 1 < tokens.length; i++) {
    if (tokens[i].text === '不' && tokens[i - 1].word && tokens[i - 1].text === tokens[i + 1].text) {
      add({ ...VBUV, titleVi: `${tokens[i - 1].text}不${tokens[i + 1].text} : câu hỏi chính phản`, ranges: [[tokens[i - 1].start, tokens[i + 1].end]] });
      break;
    }
  }

  // Classical Chinese markers (common in the classic novels).
  const found = words.filter((t) => t.text in CLASSICAL);
  if (found.length) {
    const uniq = [...new Set(found.map((t) => t.text))];
    add({
      id: 'classical',
      titleVi: 'Hư từ văn cổ',
      bodyVi: `${uniq.map((w) => CLASSICAL[w]).join('; ')}. Văn cổ rất gọn: một chữ thường là một từ.`,
      ranges: found.map(r),
    });
  }

  void sentence;
  return notes;
}
