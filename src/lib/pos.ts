// Word classes for the sentence-structure view. Data: jieba's dictionary tags (MIT), reduced to a
// coarse set by scripts/build-pos.ts and loaded in the browser on first use. A hand-written table of
// function words takes priority, because those carry the grammar and jieba's tags for them vary.
import { fetchGzipText } from './gz';

export type WordClass = 'n' | 's' | 'f' | 't' | 'v' | 'a' | 'd' | 'p' | 'c' | 'u' | 'r' | 'm' | 'q' | 'y' | 'i';

export interface PosTable {
  get(word: string): WordClass | undefined;
}

export const POS_URL = 'data/pos/jieba-pos.txt.gz';

/** Function words and common words whose class matters most for structure. */
const OVERRIDES: Record<string, WordClass> = {};
const put = (cls: WordClass, words: string) => words.split(' ').forEach((w) => (OVERRIDES[w] = cls));
put('p', '在 于 於 从 自 到 往 向 朝 对 给 跟 与 为 替 沿 由 被 把 将 比 离 以 用 同');
put('d', '只 就 便 都 也 还 又 再 才 已 已经 正 正在 不 没 没有 未 很 太 最 更 只 却 竟 乃 遂 皆 亦 即 皆 甚 极 十分 非常 一起 一直 终于 忽然 突然 立刻 马上 早已 仍 仍然 并 共 方 刚 刚刚 曾 曾经 渐渐 慢慢 一齐 俱 尽 又是 只是 一心');
put('u', '了 着 过 的 地 得 之 所 者');
put('y', '吗 呢 吧 啊 呀 么 矣 乎 哉 耶 焉 兮 罢 哩');
put('c', '和 而 而且 但 但是 可是 然而 虽然 虽 因为 所以 因此 如果 若 若是 要是 假如 倘若 只要 只有 不但 不仅 或 或者 还是 并且 于是 然后 故 则 既 既然 即使 哪怕 尽管 不过');
put('r', '我 你 他 她 它 我们 你们 他们 她们 咱们 您 自己 这 那 这个 那个 这里 那里 此 彼 其 吾 汝 尔 谁 什么 何 怎么 哪 哪里 众 大家 某');
put('v', '是 有 说 道 曰 问 答 看 见 想 要 会 能 可 可以 去 来 出 进 回 上 下 起 过来 过去 起来 出来 进来 回来 下来 下去 上来 出去 进去 回去 只见 闻 闻言 听 听见 看见 拜 放 拿 走 跑 坐 站 笑 哭 叫 让 使 令 修炼 出发 成 做 作 打 杀 飞 化 化作 前来');
put('f', '里 上 下 中 内 外 前 后 旁 边 里面 上面 下面 外面 中间 旁边 之中 之上 之下 之内 之外 之间 之后 之前 以后 以前 以上 以下');
put('t', '每天 每日 每年 每夜 天天 今天 明天 昨天 现在 当时 此时 这时 那时 后来 先 起初 最后 今日 明日 昨日 一日 当日 次日 那日 今夜 半夜 早晨 晚上 夜里 时 时候 年 月 日 夜 天明 黄昏 当年 如今 从此 至今');
put('q', '个 条 位 张 本 件 座 名 颗 块 匹 头 双 次 遍 番 场 声 句 口 股 层 枝 根 片 群 些');
put('m', '一 二 三 四 五 六 七 八 九 十 百 千 万 两 几 半 数 第一');
put('a', '大喜 高兴 欢喜 惊讶 奇怪 好 快 慢 大 小 多 少 高 低 长 短 强 弱 美 冷 热 远 近');
put('n', '天 地 人 山 水 心 剑 师父 弟子 猴王 灵石 洞府');
// Ambiguous characters resolved in context by the parser (把 as measure word, 道 as "said", etc.).

let loading: Promise<PosTable | null> | null = null;
let loaded: PosTable | null = null;

export function parsePos(text: string): PosTable {
  const map = new Map<string, WordClass>();
  let pos = 0;
  while (pos < text.length) {
    let nl = text.indexOf('\n', pos);
    if (nl < 0) nl = text.length;
    const tab = text.indexOf('\t', pos);
    if (tab > pos && tab < nl) map.set(text.slice(pos, tab), text.slice(tab + 1, nl) as WordClass);
    pos = nl + 1;
  }
  return { get: (w) => OVERRIDES[w] ?? map.get(w) };
}

/** Classes from the built-in table only (used before the data file has loaded, and in tests). */
export const BASIC_POS: PosTable = { get: (w) => OVERRIDES[w] };

export function getPos(): PosTable | null {
  return loaded;
}

export function loadPos(): Promise<PosTable | null> {
  if (!loading) {
    loading = fetchGzipText(new URL(POS_URL, document.baseURI).href)
      .then((t) => (loaded = parsePos(t)))
      .catch(() => {
        loading = null;
        return null;
      });
  }
  return loading;
}
