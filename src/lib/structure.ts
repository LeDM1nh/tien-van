// Sentence structure for learners: split a sentence into chunks (chủ ngữ, động từ, tân ngữ, thời
// gian, nơi chốn …), link each chunk to the verb it belongs to, and build a rough Vietnamese
// translation by moving the chunks into Vietnamese order. Rule-based and local: it covers common
// patterns well and says so when it is unsure, but it is not a full parser.
import type { Dictionary } from './cvdict';
import type { OfflineGloss } from './gloss';
import { glossOrGuess, shortVi, type LastResort } from './literal';
import type { PosTable, WordClass } from './pos';
import type { Token } from './segment';

export type Role =
  | 'subject'
  | 'time'
  | 'place'
  | 'adverb'
  | 'verb'
  | 'object'
  | 'complement'
  | 'ba'
  | 'bei'
  | 'partner'
  | 'predicate'
  | 'particle'
  | 'connector'
  | 'punct'
  | 'other';

export const ROLE_LABEL: Record<Role, string> = {
  subject: 'Chủ ngữ',
  time: 'Thời gian',
  place: 'Nơi chốn',
  adverb: 'Trạng ngữ',
  verb: 'Động từ',
  object: 'Tân ngữ',
  complement: 'Bổ ngữ',
  ba: 'Tân ngữ đưa lên (把)',
  bei: 'Bị động (被)',
  partner: 'Đối tượng',
  predicate: 'Vị ngữ',
  particle: 'Trợ từ',
  connector: 'Liên từ',
  punct: '',
  other: 'Khác',
};

export interface Chunk {
  start: number;
  end: number;
  text: string;
  role: Role;
  tokens: Token[];
  classes: WordClass[];
  /** Vietnamese for this chunk, already in Vietnamese order inside the chunk. */
  vi: string;
  /** For noun phrases with 的/之: what modifies what. */
  inner?: { modifier: string; head: string; labelVi: string };
}

export interface Relation {
  from: number; // chunk index
  to: number; // chunk index
  labelVi: string;
}

export interface Structure {
  chunks: Chunk[];
  relations: Relation[];
  /** Rough Vietnamese sentence built from the chunks in Vietnamese order. */
  roughVi: string;
}

interface Ctx {
  pos: PosTable;
  offline: (t: string) => OfflineGloss | null;
  dict: Dictionary | null;
  lastResort?: LastResort;
}

const PLACE_P = new Set(['在', '于', '於', '从', '自', '到', '往', '朝', '沿', '由', '离']);
const COMPLEMENT_V = new Set(['来', '去', '起', '起来', '出', '出来', '进', '进来', '回', '回来', '过', '过来', '过去', '下', '下来', '下去', '上', '上来', '上去', '出去', '进去', '回去', '到', '完', '见', '好', '住', '成', '开', '走', '掉', '着']);
const ASPECT = new Set(['了', '着', '过']);
const NP_CLASSES = new Set<WordClass>(['n', 'r', 'm', 'q', 's', 'f', 'a']);

/** Meanings chosen by role for the words that carry the grammar. */
const SENSE: Record<string, string | Partial<Record<WordClass | 'final', string>>> = {
  在: { p: 'ở', d: 'đang', v: 'ở' },
  于: 'ở',
  於: 'ở',
  从: 'từ',
  自: 'từ',
  到: { p: 'đến', v: 'đến' },
  往: 'về phía',
  向: 'về phía',
  朝: 'về phía',
  对: 'với',
  给: { p: 'cho', v: 'cho' },
  跟: 'với',
  与: 'với',
  和: { p: 'với', c: 'và' },
  为: { p: 'vì', v: 'là' },
  替: 'thay',
  比: 'hơn',
  就: 'liền',
  便: 'liền',
  都: 'đều',
  也: { d: 'cũng', y: '', final: '' },
  还: 'vẫn',
  又: 'lại',
  再: 'lại',
  才: 'mới',
  已: 'đã',
  已经: 'đã',
  正: 'đang',
  正在: 'đang',
  不: 'không',
  没: { d: 'chưa', v: 'không có' },
  没有: { d: 'chưa', v: 'không có' },
  未: 'chưa',
  很: 'rất',
  太: 'quá',
  更: 'càng',
  只: 'chỉ',
  却: 'lại',
  乃: 'bèn',
  遂: 'bèn',
  皆: 'đều',
  亦: 'cũng',
  是: 'là',
  有: 'có',
  说: 'nói',
  道: { v: 'nói', n: 'đạo' },
  曰: 'nói',
  里: 'trong',
  中: 'trong',
  内: 'trong',
  之中: 'trong',
  上: { f: 'trên', v: 'lên' },
  之上: 'trên',
  下: { f: 'dưới', v: 'xuống' },
  外: 'ngoài',
  前: 'trước',
  后: 'sau',
  以后: 'sau khi',
  之后: 'sau khi',
  起来: 'lên',
  出来: 'ra',
  进来: 'vào',
  回来: 'về',
  过来: 'tới',
  下来: 'xuống',
  下去: 'tiếp',
  出去: 'ra ngoài',
  了: '',
  着: '',
  过: { u: '', v: 'qua' },
  的: '',
  地: '',
  得: '',
  之: { u: '', r: 'nó' },
  吗: { y: 'không?' },
  呢: { y: 'nhỉ' },
  吧: { y: 'nhé' },
  啊: { y: '' },
  矣: '',
  乎: { y: 'chăng?' },
};

function classOf(tokens: Token[], i: number, pos: PosTable): WordClass {
  const t = tokens[i];
  const prev = tokens[i - 1];
  const next = tokens[i + 1];
  const known = pos.get(t.text);
  const prevCls = prev?.word ? pos.get(prev.text) : undefined;
  if (t.text === '了' && (!next || !next.word)) return 'y';
  if (ASPECT.has(t.text) && prev?.word && (prevCls === 'v' || prevCls === 'a' || prevCls === 'i')) return 'u';
  if (t.text === '把' || t.text === '将') {
    const later = tokens.slice(i + 2).some((x) => x.word && pos.get(x.text) === 'v');
    if (next?.word && later) return 'p';
    return t.text === '将' ? 'd' : 'q';
  }
  if ((t.text === '上' || t.text === '下' || t.text === '中' || t.text === '里') && prev?.word && (prevCls === 'v' || prevCls === 'i')) return 'v';
  if (t.text === '道' && (!next || !next.word)) return 'v';
  if (known) return known;
  // Unknown words: guess from their characters.
  if (t.text.length > 1) {
    if (/[里上中内外下]$/.test(t.text) && pos.get(t.text.slice(0, -1)) !== 'v') return 's';
    if (/(起来|出来|进来|回来|过来|过去|下来|下去|上来|上去|出去|进去|回去|[来去])$/.test(t.text)) return 'v';
    if (pos.get(t.text[0]) === 'v' && t.text.length <= 3) return 'v';
  }
  return 'n';
}

function gloss(t: Token, cls: WordClass, ctx: Ctx, final = false): string {
  const s = SENSE[t.text];
  if (typeof s === 'string') return s;
  if (s) {
    const pick = (final ? s.final : undefined) ?? s[cls];
    if (pick !== undefined) return pick;
  }
  let g = glossOrGuess(t, ctx.offline, ctx.dict, ctx.lastResort);
  // In a sentence, an unknown word reads better as its Hán Việt (玉阶 → ngọc giai) than as glued character meanings.
  if (g?.guess && ctx.lastResort) g = ctx.lastResort(t.text);
  if (g) return shortVi(g.short.replace(/^\[(.*)\]$/, '$1'), 22) || t.text;
  return t.text;
}

const join = (parts: string[]) => parts.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();

/** Noun phrase in Vietnamese order: head first, modifiers after, locatives in front. */
function npVi(toks: Token[], cls: WordClass[], ctx: Ctx): { vi: string; inner?: Chunk['inner'] } {
  const deIdx = toks.map((t) => t.text).lastIndexOf('的');
  const zhiIdx = deIdx < 0 ? toks.findIndex((t, i) => t.text === '之' && i > 0 && i < toks.length - 1) : -1;
  const k = deIdx >= 0 ? deIdx : zhiIdx;
  if (k > 0 && k < toks.length - 1) {
    const mod = npVi(toks.slice(0, k), cls.slice(0, k), ctx).vi;
    const head = npVi(toks.slice(k + 1), cls.slice(k + 1), ctx).vi;
    const possessor = cls.slice(0, k).every((c) => c === 'n' || c === 'r' || c === 's');
    return {
      vi: join([head, possessor ? 'của' : '', mod]),
      inner: { modifier: toks.slice(0, k + 1).map((t) => t.text).join(''), head: toks.slice(k + 1).map((t) => t.text).join(''), labelVi: possessor ? 'của ai/cái gì' : 'như thế nào' },
    };
  }
  let body = toks.map((t, i) => ({ t, c: cls[i] }));
  // Locative at the end (山洞里) goes first in Vietnamese (trong hang núi).
  let loc = '';
  const last = body[body.length - 1];
  if (body.length > 1 && last.c === 'f') {
    loc = gloss(last.t, 'f', ctx);
    body = body.slice(0, -1);
  }
  // Numbers stay in front (一个人 → một người); measure words are dropped; này/kia go last.
  const front: string[] = [];
  let demo = '';
  while (body.length > 1 && (body[0].c === 'm' || body[0].c === 'q' || (body[0].c === 'r' && /^(这|那|此|彼|这个|那个)$/.test(body[0].t.text)))) {
    const x = body.shift()!;
    if (x.c === 'm') front.push(gloss(x.t, 'm', ctx));
    else if (x.c === 'r') demo = /^(这|此|这个)/.test(x.t.text) ? 'này' : 'kia';
  }
  // Remaining words are head-final in Chinese: reverse for Vietnamese (大山 → núi lớn).
  const rest = body.length > 1 ? [...body].reverse() : body;
  return { vi: join([loc, ...front, ...rest.map((x) => gloss(x.t, x.c, ctx)), demo]) };
}

function chunkVi(role: Role, toks: Token[], cls: WordClass[], ctx: Ctx, clauseFinal: boolean): { vi: string; inner?: Chunk['inner'] } {
  switch (role) {
    case 'place':
    case 'partner':
    case 'ba':
    case 'bei': {
      const head = gloss(toks[0], 'p', ctx);
      const np = npVi(toks.slice(1), cls.slice(1), ctx);
      const lead = role === 'ba' ? '' : role === 'bei' ? 'bị' : head;
      return { vi: join([lead, np.vi]), inner: np.inner };
    }
    case 'verb':
    case 'predicate': {
      let pre = '';
      let post = '';
      const words: string[] = [];
      toks.forEach((t, i) => {
        if (cls[i] === 'u' && t.text === '了') pre = pre || 'đã';
        else if (cls[i] === 'u' && t.text === '着') pre = 'đang';
        else if (cls[i] === 'u' && t.text === '过') pre = 'đã từng';
        else if (cls[i] === 'y' && t.text === '了') post = 'rồi';
        else words.push(gloss(t, cls[i], ctx, clauseFinal && i === toks.length - 1));
      });
      return { vi: join([pre, ...words, post]) };
    }
    case 'complement':
      return { vi: join(toks.filter((t) => t.text !== '得').map((t, i) => gloss(t, cls[i + 1] ?? 'a', ctx))) };
    case 'punct':
      return { vi: '' };
    case 'particle':
      return { vi: toks.map((t, i) => (t.text === '了' ? 'rồi' : gloss(t, cls[i], ctx, true))).join(' ') };
    case 'subject':
    case 'object':
    case 'time':
      return npVi(toks, cls, ctx);
    default:
      return { vi: join(toks.map((t, i) => gloss(t, cls[i], ctx))) };
  }
}

/** Parse one sentence (tokens are sentence-relative). */
export function analyzeStructure(tokens: Token[], ctx: Ctx): Structure {
  const chunks: Chunk[] = [];
  const relations: Relation[] = [];
  const rough: string[] = [];
  let clauseStart = 0;
  // Names and the reader's own glossary terms are nouns, whatever the word list says (张 is also a measure word).
  const cls = tokens.map((t, i) => {
    const src = t.word ? ctx.offline(t.text)?.source : undefined;
    return src === 'name' || src === 'glossary' ? 'n' : classOf(tokens, i, ctx.pos);
  });

  const isBoundary = (t: Token) => !t.word && /[，,；;：:。！？!?…]/.test(t.text);
  for (let i = 0; i <= tokens.length; i++) {
    if (i < tokens.length && !isBoundary(tokens[i])) continue;
    const clause = parseClause(tokens, cls, clauseStart, i, ctx);
    const offset = chunks.length;
    chunks.push(...clause.chunks);
    relations.push(...clause.relations.map((r) => ({ ...r, from: r.from + offset, to: r.to + offset })));
    if (clause.roughVi) rough.push(clause.roughVi + (i < tokens.length && /[？?]/.test(tokens[i].text) ? '?' : ''));
    if (i < tokens.length) {
      const t = tokens[i];
      chunks.push({ start: t.start, end: t.end, text: t.text, role: 'punct', tokens: [t], classes: ['y'], vi: '' });
    }
    clauseStart = i + 1;
  }
  let roughVi = rough
    .join(', ')
    .replace(/(\S+) không \1\b/g, 'có $1 không')
    .replace(/\s+([,?])/g, '$1');
  if (roughVi) roughVi = roughVi[0].toUpperCase() + roughVi.slice(1) + (/[?]$/.test(roughVi) ? '' : '.');
  return { chunks, relations, roughVi };
}

function parseClause(all: Token[], allCls: WordClass[], from: number, to: number, ctx: Ctx): { chunks: Chunk[]; relations: Relation[]; roughVi: string } {
  const toks = all.slice(from, to);
  const cls = allCls.slice(from, to);
  const chunks: Chunk[] = [];
  let seenVerb = false;
  let hasSubject = false;
  const mk = (a: number, b: number, role: Role, clauseFinal = false) => {
    const tk = toks.slice(a, b);
    const cl = cls.slice(a, b);
    const { vi, inner } = chunkVi(role, tk, cl, ctx, clauseFinal);
    chunks.push({ start: tk[0].start, end: tk[tk.length - 1].end, text: tk.map((t) => t.text).join(''), role, tokens: tk, classes: cl, vi, inner });
  };
  const npEnd = (i: number): number => {
    let j = i;
    while (j < toks.length && toks[j].word) {
      const c = cls[j];
      if (NP_CLASSES.has(c)) {
        // An adjective only belongs to the noun phrase when a noun or 的 follows it.
        if (c === 'a' && !(cls[j + 1] && (NP_CLASSES.has(cls[j + 1]) && cls[j + 1] !== 'a' || toks[j + 1]?.text === '的'))) break;
        j++;
      } else if ((toks[j].text === '的' || toks[j].text === '之') && j > i && toks[j + 1]?.word && NP_CLASSES.has(cls[j + 1])) j++;
      else if ((c === 'v' || c === 'i') && toks[j + 1]?.text === '的' && j + 2 < toks.length) j += 1; // 修炼的人: verb clause modifying a noun
      else break;
    }
    return j;
  };

  let i = 0;
  while (i < toks.length) {
    const t = toks[i];
    const c = cls[i];
    if (!t.word) {
      mk(i, i + 1, 'punct');
      i++;
      continue;
    }
    const finalHere = i === toks.length - 1 || !toks[i + 1].word;
    if (c === 'c') {
      mk(i, i + 1, 'connector');
      i++;
    } else if (c === 'y' && finalHere) {
      mk(i, i + 1, 'particle', true);
      i++;
    } else if (c === 'p') {
      const j = Math.max(i + 1, npEnd(i + 1));
      const role: Role = t.text === '把' || t.text === '将' ? 'ba' : t.text === '被' ? 'bei' : PLACE_P.has(t.text) ? 'place' : 'partner';
      mk(i, j, role);
      i = j;
    } else if (c === 't') {
      let j = i + 1;
      while (j < toks.length && (cls[j] === 't' || cls[j] === 'f')) j++;
      mk(i, j, 'time');
      i = j;
    } else if (c === 'd') {
      let j = i + 1;
      while (j < toks.length && cls[j] === 'd') j++;
      mk(i, j, 'adverb');
      i = j;
    } else if (c === 'v' || c === 'i') {
      let j = i + 1;
      while (j < toks.length && toks[j].word && (cls[j] === 'u' && ASPECT.has(toks[j].text) || (COMPLEMENT_V.has(toks[j].text) && cls[j] !== 'n' && j === i + 1) || (cls[j] === 'y' && toks[j].text === '了'))) j++;
      mk(i, j, 'verb', j >= toks.length || !toks[j]?.word);
      seenVerb = true;
      i = j;
      if (toks[i]?.text.startsWith('得') && (toks[i].text.length > 1 || toks[i + 1]?.word)) {
        let k = i + 1;
        while (k < toks.length && toks[k].word) k++;
        mk(i, k, 'complement');
        i = k;
      }
    } else if (c === 'a' && !seenVerb && npEnd(i) === i) {
      let j = i + 1;
      while (j < toks.length && toks[j].word && (cls[j] === 'u' || cls[j] === 'y')) j++;
      mk(i, j, 'predicate', true);
      seenVerb = true;
      i = j;
    } else if (NP_CLASSES.has(c)) {
      const j = Math.max(i + 1, npEnd(i));
      const lastCls = cls[j - 1];
      let role: Role;
      if (seenVerb) role = 'object';
      else if (lastCls === 's' || lastCls === 'f') role = 'place';
      else if (!hasSubject) role = 'subject';
      else role = 'object'; // topic-like noun phrase before the verb
      if (role === 'subject') hasSubject = true;
      mk(i, j, role);
      i = j;
    } else {
      mk(i, i + 1, 'other');
      i++;
    }
  }

  // 就/便/已 already say "then/already": 便拜了 → liền bái, not liền đã bái.
  chunks.forEach((ch, k) => {
    const prev = chunks[k - 1];
    if (ch.role === 'verb' && ch.vi.startsWith('đã ') && prev?.role === 'adverb' && /[就便已才遂乃]/.test(prev.text)) ch.vi = ch.vi.slice(3);
  });

  // Relations: every chunk points at the verb it belongs to.
  const relations: Relation[] = [];
  const verbs = chunks.map((ch, k) => (ch.role === 'verb' || ch.role === 'predicate' ? k : -1)).filter((k) => k >= 0);
  const nextVerb = (k: number) => verbs.find((v) => v > k);
  const prevVerb = (k: number) => [...verbs].reverse().find((v) => v < k);
  const PRE: Partial<Record<Role, string>> = { subject: 'ai / cái gì', time: 'khi nào', place: 'ở đâu', adverb: 'thế nào', ba: 'xử lý cái gì', bei: 'do ai', partner: 'với / cho ai' };
  const POST: Partial<Record<Role, string>> = { object: 'cái gì', complement: 'kết quả, mức độ', place: 'ở đâu', partner: 'so với / với ai', particle: 'ngữ khí' };
  chunks.forEach((ch, k) => {
    if (ch.role === 'punct' || ch.role === 'verb' || ch.role === 'predicate') return;
    const nv = nextVerb(k);
    const pv = prevVerb(k);
    if (PRE[ch.role] && nv !== undefined && !(ch.role === 'place' && pv !== undefined && nv === undefined)) relations.push({ from: k, to: nv, labelVi: PRE[ch.role]! });
    else if (POST[ch.role] && pv !== undefined) relations.push({ from: k, to: pv, labelVi: POST[ch.role]! });
  });

  return { chunks, relations, roughVi: roughOrder(chunks, verbs) };
}

/** Put chunks into Vietnamese order: place, partner and 把-object phrases move after the verb. */
function roughOrder(chunks: Chunk[], verbs: number[]): string {
  if (!verbs.length) return join(chunks.map((c) => c.vi));
  const out: string[] = [];
  const moved: Chunk[] = [];
  let lastVerbOut = -1;
  chunks.forEach((ch, k) => {
    if (ch.role === 'punct') return;
    const beforeVerb = verbs.some((v) => v > k) && !verbs.some((v) => v < k);
    if (beforeVerb && (ch.role === 'place' || ch.role === 'partner')) {
      moved.push(ch);
      return;
    }
    if (ch.role === 'ba') {
      moved.unshift(ch); // đem X → after the verb: đặt X lên …
      return;
    }
    out.push(ch.vi);
    if (ch.role === 'verb' || ch.role === 'predicate') lastVerbOut = out.length - 1;
    // After the first verb's object (or right after the verb), insert the moved phrases.
    const next = chunks[k + 1];
    const verbDone = lastVerbOut >= 0 && (ch.role === 'object' || ch.role === 'verb' || ch.role === 'predicate') && !(next && next.role === 'object');
    if (verbDone && moved.length) out.push(...moved.splice(0).map((m) => m.vi));
  });
  out.push(...moved.map((m) => m.vi));
  return join(out);
}
