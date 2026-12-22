import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  LIMITS,
  type AnalysisResult,
  type AnalyzeRequest,
  type GlossaryHint,
  type LookupRequest,
  type Range,
} from "../../shared/api";
import {
  splitSentences,
  sentenceAt,
  type SentenceSpan,
} from "../../shared/text";
import { ApiFailure, lookup } from "../lib/api";
import {
  getBook,
  getChapter,
  getRefinements,
  listGlossary,
  putGlossary,
  putRefinements,
  recordLookup,
  saveProgress,
  type BookMeta,
  type ChapterRecord,
  type GlossaryEntry,
} from "../lib/db";
import { loadDictionary, getDictionary, type Dictionary } from "../lib/cvdict";
import { CULTIVATION_TERMS } from "../lib/dict";
import { offlineGloss, type OfflineGloss } from "../lib/gloss";
import { pinyin as pinyinPro } from "pinyin-pro";
import { hanVietSync, loadHanViet, titleCase } from "../lib/hanviet";
import {
  dictEntriesFor,
  glossOrGuess,
  phrasesAround,
  shortVi,
  type LastResort,
} from "../lib/literal";
import { detectNames } from "../lib/names";
import { BASIC_POS, getPos, loadPos, type PosTable } from "../lib/pos";
import { analyzeStructure } from "../lib/structure";
import { getHsk, hskLabel, loadHsk, type HskTable } from "../lib/hsk";
import { chapterStats, wordStatus, type ChapterStats } from "../lib/progress";
import {
  machineTranslationState,
  prepareTranslator,
  translateZhVi,
} from "../lib/translate";
import { segmentParagraph, type ForcedSpan, type Token } from "../lib/segment";
import { speakWord } from "../lib/humanAudio";
import { chapterReview, saveWord, type ReviewItem } from "../lib/vocab";
import { SAMPLE_PARAGRAPHS, sampleAnalysisFor } from "../sample/sample";
import { useApp } from "../state";
import { HoverCard, type Contextual } from "./HoverCard";
import { Paragraph } from "./Paragraph";
import { ReviewDialog } from "./ReviewDialog";
import { StrokeDialog } from "./StrokeDialog";
import { SentencePanel } from "./SentencePanel";

const PAGE_CHARS = 2400;

interface Props {
  bookId: string;
  initialChapter?: number;
  onBack: () => void;
  onGlossary: (bookId: string) => void;
}

interface CardState {
  p: number;
  s: number;
  e: number;
  pinned: boolean;
  kb: boolean; // opened from the keyboard
}

interface PanelState {
  p: number;
  sentence: SentenceSpan;
}

/** Split paragraphs into pages at paragraph boundaries. */
export function paginate(
  paragraphs: string[],
  pageChars = PAGE_CHARS,
): number[][] {
  const pages: number[][] = [];
  let cur: number[] = [];
  let size = 0;
  paragraphs.forEach((p, i) => {
    if (cur.length && size + p.length > pageChars) {
      pages.push(cur);
      cur = [];
      size = 0;
    }
    cur.push(i);
    size += p.length;
  });
  if (cur.length) pages.push(cur);
  return pages.length ? pages : [[]];
}

function clipSentence(
  sent: SentenceSpan,
  focusStart: number,
  focusEnd: number,
): SentenceSpan {
  if (sent.text.length <= LIMITS.sentenceChars) return sent;
  const half = Math.floor(LIMITS.sentenceChars / 2);
  let start = Math.max(
    sent.start,
    Math.min(focusStart - half, sent.end - LIMITS.sentenceChars),
  );
  // never split a surrogate pair
  const full = sent.text;
  let rel = start - sent.start;
  if (rel > 0 && /[\uDC00-\uDFFF]/.test(full[rel])) rel--;
  start = sent.start + rel;
  const end = Math.min(sent.end, start + LIMITS.sentenceChars);
  void focusEnd;
  return { start, end, text: full.slice(rel, end - sent.start) };
}

export function Reader({ bookId, initialChapter, onBack, onGlossary }: Props) {
  const { status, vocabByTerm, refreshVocab, toast, known, setKnown } =
    useApp();
  const [book, setBook] = useState<BookMeta | null>(null);
  const [chapterIdx, setChapterIdx] = useState<number | null>(null);
  const [chapter, setChapter] = useState<ChapterRecord | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [glossary, setGlossary] = useState<GlossaryEntry[]>([]);
  const [refinements, setRefinements] = useState<Record<number, ForcedSpan[]>>(
    {},
  );
  const [page, setPage] = useState(0);
  const [hover, setHover] = useState<{ p: number; s: number } | null>(null);
  const [card, setCard] = useState<CardState | null>(null);
  const [lookups, setLookups] = useState<Record<string, Contextual>>({});
  const [panel, setPanel] = useState<PanelState | null>(null);
  const [phraseHL, setPhraseHL] = useState<{
    p: number;
    ranges: Range[];
  } | null>(null);
  const [focus, setFocus] = useState<{ p: number; s: number } | null>(null);
  const [review, setReview] = useState<ReviewItem[] | null>(null);
  const [zhSize, setZhSize] = useState(
    () => Number(localStorage.getItem("tv-zh-size")) || 26,
  );
  const [dict, setDict] = useState<Dictionary | null>(() => getDictionary());
  const [showVi, setShowVi] = useState(
    () => localStorage.getItem("tv-show-vi") === "1",
  );
  const [tipHidden, setTipHidden] = useState(
    () => localStorage.getItem("tv-hide-reader-tip") === "1",
  );
  const hideTip = () => {
    setTipHidden(true);
    localStorage.setItem("tv-hide-reader-tip", "1");
  };
  const [showTr, setShowTr] = useState(
    () => localStorage.getItem("tv-show-tr") === "1",
  );
  const [pos, setPos] = useState<PosTable | null>(() => getPos());
  // Display options (saved per browser): pinyin for all words / only words not yet known / none,
  // tone colours, and LingQ-style colouring of new and learning words.
  const [pyMode, setPyMode] = useState<"all" | "unknown" | "none">(
    () =>
      (localStorage.getItem("tv-py-mode") as "all" | "unknown" | "none") ||
      "all",
  );
  const [toneColors, setToneColors] = useState(
    () => localStorage.getItem("tv-tones") === "1",
  );
  const [markStatus, setMarkStatus] = useState(
    () => localStorage.getItem("tv-mark-status") === "1",
  );
  const [hsk, setHsk] = useState<HskTable | null>(() => getHsk());
  const [stats, setStats] = useState<ChapterStats | null>(null);
  const [strokes, setStrokes] = useState<string | null>(null);
  // "I know the rest of this page" (LingQ): ask first, then offer an undo.
  const [pageKnown, setPageKnown] = useState<
    { step: "confirm" } | { step: "done"; terms: string[] } | null
  >(null);
  useEffect(() => setPageKnown(null), [page, chapterIdx]);
  useEffect(() => {
    let alive = true;
    loadHsk().then((h) => alive && h && setHsk(h));
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    if (showTr && !pos) loadPos().then((p) => p && setPos(p));
  }, [showTr, pos]);

  useEffect(() => {
    let alive = true;
    loadDictionary().then((d) => alive && d && setDict(d));
    return () => {
      alive = false;
    };
  }, []);

  const container = useRef<HTMLDivElement>(null);
  const restoreTo = useRef<number | null>(null);
  const hideTimer = useRef<number | undefined>(undefined);
  const dragging = useRef<{ x: number; y: number; moved: boolean } | null>(
    null,
  );
  const lastSelection = useRef("");
  const tokenCache = useRef(
    new Map<number, { key: string; tokens: Token[] }>(),
  );
  const quietFocus = useRef(false); // focus returned after closing a card should not reopen it

  // ---------- loading ----------
  useEffect(() => {
    let alive = true;
    (async () => {
      const b = await getBook(bookId);
      if (!alive) return;
      if (!b) {
        setLoadError("Không tìm thấy truyện này. Có thể nó đã bị xóa.");
        return;
      }
      setBook(b);
      setGlossary(await listGlossary(bookId));
      const ch = initialChapter ?? b.progress?.chapter ?? 0;
      restoreTo.current =
        initialChapter === undefined || initialChapter === b.progress?.chapter
          ? (b.progress?.paragraph ?? 0)
          : 0;
      setChapterIdx(Math.min(ch, b.chapterTitles.length - 1));
    })().catch(() =>
      setLoadError("Không mở được dữ liệu truyện trong trình duyệt."),
    );
    return () => {
      alive = false;
    };
  }, [bookId, initialChapter]);

  useEffect(() => {
    if (chapterIdx === null) return;
    let alive = true;
    (async () => {
      const ch = await getChapter(bookId, chapterIdx);
      if (!alive) return;
      if (!ch) {
        setLoadError("Chương này bị thiếu dữ liệu.");
        return;
      }
      const refs: Record<number, ForcedSpan[]> = {};
      await Promise.all(
        ch.paragraphs.map(async (_, i) => {
          const r = await getRefinements(`${bookId}:${chapterIdx}:${i}`);
          if (r.length) refs[i] = r;
        }),
      );
      if (!alive) return;
      tokenCache.current.clear();
      setRefinements(refs);
      setChapter(ch);
      setCard(null);
      setPanel(null);
      setPhraseHL(null);
      setFocus(null);
      const target = restoreTo.current ?? 0;
      const pages = paginate(ch.paragraphs);
      setPage(
        Math.max(
          0,
          pages.findIndex((pg) => pg.includes(target)),
        ),
      );
      if (restoreTo.current === null) saveProgress(bookId, chapterIdx, 0);
    })();
    return () => {
      alive = false;
    };
  }, [bookId, chapterIdx]);

  const pages = useMemo(
    () => (chapter ? paginate(chapter.paragraphs) : [[]]),
    [chapter],
  );
  const pageParas = pages[Math.min(page, pages.length - 1)] ?? [];

  const isSample = !!(
    book?.sample &&
    chapterIdx === 0 &&
    chapter &&
    chapter.paragraphs.every((t, i) => SAMPLE_PARAGRAPHS[i]?.text === t)
  );
  const glossaryMap = useMemo(
    () => new Map(glossary.map((g) => [g.term, g])),
    [glossary],
  );
  // Likely names in this chapter (people, places, sects) that the dictionary doesn't know.
  const names = useMemo(
    () =>
      chapter && !isSample
        ? detectNames(
            chapter.paragraphs.join("\n"),
            dict,
            glossary.map((g) => g.term),
          )
        : new Map<string, "person" | "place">(),
    [chapter, isSample, dict, glossary],
  );
  const [hvReady, setHvReady] = useState(false);
  useEffect(() => {
    loadHanViet().then(
      () => setHvReady(true),
      () => {},
    );
  }, []);
  const terms = useMemo(
    () => [
      ...new Set([
        ...CULTIVATION_TERMS,
        ...glossary.map((g) => g.term),
        ...names.keys(),
      ]),
    ],
    [glossary, names],
  );
  const termsKey = useMemo(() => terms.join("|"), [terms]);

  const tokensFor = useCallback(
    (p: number): Token[] => {
      if (!chapter) return [];
      const forced: ForcedSpan[] = isSample
        ? SAMPLE_PARAGRAPHS[p].tokens
            .filter((t) => t.pinyin)
            .map((t) => ({ start: t.start, end: t.end, pinyin: t.pinyin }))
        : (refinements[p] ?? []);
      const key = `${termsKey}#${dict && !isSample ? "d" : ""}#${JSON.stringify(forced)}`;
      const hit = tokenCache.current.get(p);
      if (hit && hit.key === key) return hit.tokens;
      const tokens = segmentParagraph(chapter.paragraphs[p], {
        forced,
        terms: isSample ? [] : terms,
        dict: isSample ? undefined : (dict ?? undefined),
      });
      tokenCache.current.set(p, { key, tokens });
      return tokens;
    },
    [chapter, isSample, refinements, terms, termsKey, dict],
  );

  const sampleInfo = useCallback(
    (p: number, s: number) =>
      isSample
        ? (SAMPLE_PARAGRAPHS[p]?.tokens.find(
            (t) => t.start === s && t.pinyin,
          ) ?? null)
        : null,
    [isSample],
  );

  const glossFor = useCallback(
    (term: string): OfflineGloss | null => {
      const g = offlineGloss(term, {
        glossary: glossaryMap,
        vocab: vocabByTerm,
      });
      if (g) return g;
      const kind = names.get(term);
      if (!kind) return null;
      const hv = hvReady
        ? hanVietSync(term, pinyinPro(term, { type: "array" }))
        : null;
      return {
        vi: hv ? titleCase(hv) : "",
        role:
          kind === "person"
            ? "Có thể là tên người. Bấm + Thuật ngữ để sửa cách gọi."
            : "Có thể là tên nơi chốn, môn phái. Bấm + Thuật ngữ để sửa cách gọi.",
        source: "name",
      };
    },
    [glossaryMap, vocabByTerm, names, hvReady],
  );

  // Words no source knows still get their Hán Việt reading (never a blank).
  const lastResort: LastResort = useCallback(
    (term: string) => {
      const syl = pinyinPro(term, { type: "array" });
      const hv = hvReady ? hanVietSync(term, syl) : null;
      const reading = hv || syl.join(" ");
      return {
        short: hv ? `[${hv}]` : reading,
        full: `Chưa có trong từ điển. Âm Hán Việt: ${hv || "—"} (pinyin ${syl.join(" ")}).`,
        source: "hanviet",
      };
    },
    [hvReady],
  );

  // Rough Vietnamese for a paragraph, sentence by sentence, from the structure rules.
  const roughFor = useCallback(
    (p: number, sp: SentenceSpan): string => {
      const toks = tokensFor(p);
      return analyzeStructure(
        toks.filter((t) => t.start >= sp.start && t.end <= sp.end),
        { pos: pos ?? BASIC_POS, offline: glossFor, dict, lastResort },
      ).roughVi;
    },
    [tokensFor, pos, glossFor, dict, lastResort],
  );
  const [trHover, setTrHover] = useState<{
    p: number;
    start: number;
    end: number;
  } | null>(null);

  // Short meaning under each word ("nghĩa dưới chữ"), from local data only.
  const viFor = useCallback(
    (t: Token): string | undefined => {
      const g = glossOrGuess(t, glossFor, dict, lastResort);
      return g ? shortVi(g.short, 14) : undefined;
    },
    [glossFor, dict, lastResort],
  );

  // Names and glossary terms are not vocabulary to learn, so they get no status.
  const statusSources = useMemo(
    () => ({ known, vocab: vocabByTerm }),
    [known, vocabByTerm],
  );
  const isNameLike = useCallback(
    (term: string) => names.has(term) || glossaryMap.has(term),
    [names, glossaryMap],
  );
  const statusFor = useCallback(
    (t: Token) =>
      isNameLike(t.text) ? undefined : wordStatus(t.text, statusSources),
    [isNameLike, statusSources],
  );
  const needStatus = pyMode === "unknown" || markStatus;

  // Chapter statistics (share of known words, new words by HSK level), computed after the page renders.
  useEffect(() => {
    if (!chapter || isSample) {
      setStats(null);
      return;
    }
    const id = window.setTimeout(() => {
      setStats(
        chapterStats(
          chapter.paragraphs.map((_, i) => tokensFor(i)),
          statusSources,
          { skip: isNameLike, hsk },
        ),
      );
    }, 150);
    return () => window.clearTimeout(id);
  }, [chapter, isSample, tokensFor, statusSources, isNameLike, hsk]);

  // ---------- restore scroll position & track progress ----------
  useLayoutEffect(() => {
    if (!chapter || restoreTo.current === null) return;
    const target = restoreTo.current;
    if (!pageParas.includes(target)) return;
    restoreTo.current = null;
    const el = container.current?.querySelector(`.para[data-p="${target}"]`);
    if (el && target > 0) el.scrollIntoView({ block: "start" });
    else window.scrollTo({ top: 0 });
  }, [chapter, pageParas]);

  const currentPara = useRef(0);
  useEffect(() => {
    if (!chapter || chapterIdx === null) return;
    const visible = new Set<number>();
    let saveTimer: number | undefined;
    const save = () => saveProgress(bookId, chapterIdx, currentPara.current);
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const p = Number((e.target as HTMLElement).dataset.p);
          if (e.isIntersecting) visible.add(p);
          else visible.delete(p);
        }
        if (visible.size && restoreTo.current === null) {
          currentPara.current = Math.min(...visible);
          window.clearTimeout(saveTimer);
          saveTimer = window.setTimeout(save, 500);
        }
      },
      { rootMargin: "-70px 0px -40% 0px" },
    );
    container.current
      ?.querySelectorAll(".para")
      .forEach((el) => io.observe(el));
    const onHide = () => {
      if (document.visibilityState === "hidden") save();
    };
    window.addEventListener("pagehide", save);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      io.disconnect();
      window.clearTimeout(saveTimer);
      window.removeEventListener("pagehide", save);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [bookId, chapter, chapterIdx, page]);

  // ---------- refinements ----------
  const refine = useCallback(
    (p: number, spans: ForcedSpan[]) => {
      if (isSample || chapterIdx === null) return;
      setRefinements((prev) => {
        const kept = (prev[p] ?? []).filter(
          (old) => !spans.some((n) => old.start < n.end && n.start < old.end),
        );
        const next = [...kept, ...spans].sort((a, b) => a.start - b.start);
        putRefinements(`${bookId}:${chapterIdx}:${p}`, next).catch(
          () => undefined,
        );
        return { ...prev, [p]: next };
      });
    },
    [bookId, chapterIdx, isSample],
  );

  // ---------- context for Claude ----------
  const glossaryHints = useCallback(
    (text: string): GlossaryHint[] =>
      glossary
        .filter((g) => text.includes(g.term))
        .slice(0, LIMITS.glossaryEntries)
        .map((g) => ({
          term: g.term,
          vi: g.vi.slice(0, LIMITS.glossaryFieldChars),
          kind: g.kind,
          note: g.note ? g.note.slice(0, LIMITS.glossaryFieldChars) : undefined,
        })),
    [glossary],
  );

  const previousContext = useCallback(
    (p: number, sentStart: number): string => {
      if (!chapter) return "";
      const sents = splitSentences(chapter.paragraphs[p]).filter(
        (s) => s.end <= sentStart,
      );
      let ctx = sents.length ? sents[sents.length - 1].text : "";
      if (!ctx && p > 0) {
        const prev = splitSentences(chapter.paragraphs[p - 1]);
        ctx = prev.length ? prev[prev.length - 1].text : "";
      }
      return ctx.slice(-LIMITS.contextChars);
    },
    [chapter],
  );

  const lookupKey = (c: { p: number; s: number; e: number }) =>
    `${chapterIdx}:${c.p}:${c.s}:${c.e}`;

  const startLookup = useCallback(
    (c: { p: number; s: number; e: number }, force = false) => {
      if (!chapter || !status.configured || isSample) return;
      const key = lookupKey(c);
      if (!force && lookups[key] && lookups[key].status !== "error") return;
      const para = chapter.paragraphs[c.p];
      const sent = clipSentence(sentenceAt(para, c.s), c.s, c.e);
      const context = previousContext(c.p, sent.start);
      const req: LookupRequest = {
        sentence: sent.text,
        start: c.s - sent.start,
        end: Math.min(c.e, sent.end) - sent.start,
        context: context || undefined,
        glossary: glossaryHints(sent.text + context),
      };
      setLookups((l) => ({ ...l, [key]: { status: "loading" } }));
      lookup(req)
        .then((result) => {
          const absStart = sent.start + result.unit.start;
          const absEnd = sent.start + result.unit.end;
          const token = tokensFor(c.p).find((t) => t.start === c.s);
          const done: Contextual = { status: "done", result };
          if (absStart !== c.s || absEnd !== c.e) {
            // Claude chose a different unit: re-segment so highlight and pinyin follow it.
            const newKey = lookupKey({ p: c.p, s: absStart, e: absEnd });
            setLookups((l) => ({ ...l, [key]: done, [newKey]: done }));
            refine(c.p, [
              {
                start: absStart,
                end: absEnd,
                pinyin: result.pinyin || undefined,
              },
            ]);
            setCard((cur) =>
              cur && cur.p === c.p && cur.s === c.s
                ? { ...cur, s: absStart, e: absEnd }
                : cur,
            );
            setHover((h) =>
              h && h.p === c.p && h.s === c.s ? { p: c.p, s: absStart } : h,
            );
          } else {
            setLookups((l) => ({ ...l, [key]: done }));
            if (
              result.pinyin &&
              token &&
              result.pinyin.replace(/\s/g, "") !==
                token.pinyin.replace(/\s/g, "")
            ) {
              refine(c.p, [{ start: c.s, end: c.e, pinyin: result.pinyin }]);
            }
          }
        })
        .catch((e: unknown) => {
          setLookups((l) => ({
            ...l,
            [key]: {
              status: "error",
              error:
                e instanceof ApiFailure
                  ? e.messageVi
                  : "Không tra được. Hãy thử lại.",
            },
          }));
        });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      chapter,
      status.configured,
      isSample,
      lookups,
      previousContext,
      glossaryHints,
      refine,
      tokensFor,
      chapterIdx,
    ],
  );

  // Dwell: after the card has stayed on one word, count the lookup and ask Claude (debounced hover).
  const cardKey = card ? `${card.p}:${card.s}:${card.e}` : "";
  useEffect(() => {
    if (!card || !chapter || chapterIdx === null || !book) return;
    const t = window.setTimeout(
      () => {
        const tok = tokensFor(card.p).find((x) => x.start === card.s);
        if (!tok) return;
        recordLookup({
          bookId,
          chapter: chapterIdx,
          term: tok.text,
          pinyin: tok.pinyin,
          sentence: sentenceAt(chapter.paragraphs[card.p], card.s).text,
          paragraph: card.p,
        }).catch(() => undefined);
        startLookup(card);
      },
      card.pinned ? 0 : 650,
    );
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cardKey, card?.pinned]);

  // The sentence under the pointer (or from a hovered translation line), so its extent is visible.
  const pointed = card ?? hover;
  const activeSentence = useMemo(() => {
    if (trHover) return trHover;
    if (!pointed || !chapter) return null;
    const sp = sentenceAt(chapter.paragraphs[pointed.p], pointed.s);
    return { p: pointed.p, start: sp.start, end: sp.end };
  }, [trHover, pointed?.p, pointed?.s, chapter]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- highlight classes (applied directly to avoid re-rendering paragraphs) ----------
  useLayoutEffect(() => {
    const root = container.current;
    if (!root) return;
    root
      .querySelectorAll(
        ".tok.hl, .tok.pinned, .tok.phr, .tok.sent, .tok.sent-hover",
      )
      .forEach((el) =>
        el.classList.remove("hl", "pinned", "phr", "sent", "sent-hover"),
      );
    const mark = (p: number, a: number, b: number, cls: string) =>
      root
        .querySelectorAll<HTMLElement>(`.tok[data-p="${p}"]`)
        .forEach((el) => {
          if (Number(el.dataset.s) >= a && Number(el.dataset.e) <= b)
            el.classList.add(cls);
        });
    // The sentence shown in the analysis panel stays marked while the panel is open.
    if (panel) mark(panel.p, panel.sentence.start, panel.sentence.end, "sent");
    if (activeSentence)
      mark(
        activeSentence.p,
        activeSentence.start,
        activeSentence.end,
        "sent-hover",
      );
    const tokEl = (p: number, s: number) =>
      root.querySelector(`.tok[data-p="${p}"][data-s="${s}"]`);
    if (hover) tokEl(hover.p, hover.s)?.classList.add("hl");
    if (card)
      tokEl(card.p, card.s)?.classList.add(card.pinned ? "pinned" : "hl");
    if (phraseHL) {
      root
        .querySelectorAll<HTMLElement>(`.tok[data-p="${phraseHL.p}"]`)
        .forEach((el) => {
          const s = Number(el.dataset.s);
          const e = Number(el.dataset.e);
          if (
            phraseHL.ranges.some(([a, b]) => s < b && a < e) &&
            el.classList.contains("w")
          )
            el.classList.add("phr");
        });
    }
  });

  // ---------- interaction helpers ----------
  const tokenFromEvent = (
    target: EventTarget | null,
  ): { p: number; s: number; e: number; el: HTMLElement } | null => {
    const el = (target as Element | null)?.closest?.(
      ".tok.w",
    ) as HTMLElement | null;
    if (!el || !container.current?.contains(el)) return null;
    return {
      p: Number(el.dataset.p),
      s: Number(el.dataset.s),
      e: Number(el.dataset.e),
      el,
    };
  };

  const scheduleHide = () => {
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => {
      setCard((c) => (c?.pinned ? c : null));
      setHover(null);
    }, 220);
  };

  const openPanelFor = useCallback(
    (p: number, start: number, end: number) => {
      if (!chapter) return;
      const para = chapter.paragraphs[p];
      const sents = splitSentences(para).filter(
        (s) => s.start < end && start < s.end,
      );
      if (!sents.length) return;
      let span: SentenceSpan = {
        start: sents[0].start,
        end: sents[sents.length - 1].end,
        text: para.slice(sents[0].start, sents[sents.length - 1].end),
      };
      span = clipSentence(span, start, end);
      // Trim leading/trailing whitespace while keeping exact offsets.
      const lead = span.text.length - span.text.trimStart().length;
      const trail = span.text.length - span.text.trimEnd().length;
      span = {
        start: span.start + lead,
        end: span.end - trail,
        text: span.text.trim(),
      };
      setPanel({ p, sentence: span });
      setPhraseHL(null);
    },
    [chapter],
  );

  function pointToOffset(
    node: Node,
    offset: number,
    isEnd: boolean,
  ): { p: number; off: number } | null {
    const el = node.nodeType === 3 ? node.parentElement : (node as Element);
    if (!el) return null;
    const tok = el.closest(".tok") as HTMLElement | null;
    if (tok) {
      const s = Number(tok.dataset.s);
      const e = Number(tok.dataset.e);
      const inHz = node.nodeType === 3 && el.classList.contains("hz");
      return {
        p: Number(tok.dataset.p),
        off: inHz ? Math.min(e, s + offset) : isEnd && offset > 0 ? e : s,
      };
    }
    const child = el.childNodes[offset] as Element | undefined;
    const find = (c: Element | undefined) =>
      (c?.matches?.(".tok")
        ? c
        : c?.querySelector?.(".tok")) as HTMLElement | null;
    const t = find(child);
    if (t) return { p: Number(t.dataset.p), off: Number(t.dataset.s) };
    const all = el.querySelectorAll<HTMLElement>(".tok");
    const last = all[all.length - 1];
    return last
      ? { p: Number(last.dataset.p), off: Number(last.dataset.e) }
      : null;
  }

  const checkSelection = useCallback((): boolean => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0 || !chapter)
      return false;
    const range = sel.getRangeAt(0);
    if (!container.current?.contains(range.commonAncestorContainer))
      return false;
    const a = pointToOffset(range.startContainer, range.startOffset, false);
    let b = pointToOffset(range.endContainer, range.endOffset, true);
    if (!a || !b) return false;
    if (b.p !== a.p) b = { p: a.p, off: chapter.paragraphs[a.p].length };
    const text = chapter.paragraphs[a.p].slice(a.off, b.off);
    if (!/\p{Script=Han}/u.test(text)) return false;
    const key = `${a.p}:${a.off}:${b.off}`;
    if (key === lastSelection.current && panel) return true;
    lastSelection.current = key;
    setCard((c) => (c?.pinned ? null : c));
    setHover(null);
    setCard(null);
    openPanelFor(a.p, a.off, b.off);
    return true;
  }, [chapter, openPanelFor, panel]);

  // Touch long-press selections arrive through selectionchange.
  useEffect(() => {
    let t: number | undefined;
    const onSel = () => {
      window.clearTimeout(t);
      t = window.setTimeout(() => {
        if (!dragging.current) checkSelection();
      }, 600);
    };
    document.addEventListener("selectionchange", onSel);
    return () => {
      document.removeEventListener("selectionchange", onSel);
      window.clearTimeout(t);
    };
  }, [checkSelection]);

  const closeCard = useCallback(
    (returnFocus: boolean) => {
      setCard((c) => {
        if (c && returnFocus) {
          const el = container.current?.querySelector<HTMLElement>(
            `.tok[data-p="${c.p}"][data-s="${c.s}"]`,
          );
          window.setTimeout(() => {
            quietFocus.current = true;
            el?.focus();
            quietFocus.current = false;
          }, 0);
        }
        return null;
      });
      setHover(null);
    },
    [setCard],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (card) closeCard(card.kb || card.pinned);
      else if (review) setReview(null);
      else if (panel) {
        setPanel(null);
        setPhraseHL(null);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [card, panel, review, closeCard]);

  // ---------- chapter navigation ----------
  function goChapter(i: number) {
    if (!book || i < 0 || i >= book.chapterTitles.length) return;
    restoreTo.current = null;
    setChapterIdx(i);
    window.scrollTo({ top: 0 });
  }
  function goPage(i: number) {
    setPage(i);
    setCard(null);
    window.scrollTo({ top: 0 });
    if (chapterIdx !== null) saveProgress(bookId, chapterIdx, pages[i][0] ?? 0);
  }

  async function openReview() {
    if (chapterIdx === null) return;
    setReview(
      await chapterReview(bookId, chapterIdx, (t) => glossFor(t)?.vi ?? ""),
    );
  }

  // ---------- actions ----------
  async function saveFromCard(
    meaning: string,
    source: "claude" | "offline" | "sample" | "glossary" | "user",
  ) {
    if (!card || !chapter || !book || chapterIdx === null) return;
    const tok = tokensFor(card.p).find((t) => t.start === card.s);
    if (!tok) return;
    const ctx = lookups[lookupKey(card)]?.result;
    await saveWord({
      term: tok.text,
      pinyin: ctx?.pinyin || tok.pinyin,
      meaning: { vi: meaning, source, addedAt: Date.now() },
      example: {
        sentence: sentenceAt(chapter.paragraphs[card.p], card.s).text.trim(),
        bookId,
        bookTitle: book.title,
        chapterIndex: chapterIdx,
        chapterTitle: book.chapterTitles[chapterIdx],
        paragraph: card.p,
        addedAt: Date.now(),
      },
    });
    await refreshVocab();
    toast(`Đã lưu “${tok.text}” vào Sổ từ`);
  }

  /** Save a word from the chapter's new-word list, with its first sentence in the chapter as example. */
  async function savePreview(p: number, tok: Token, meaning: string) {
    if (!chapter || !book || chapterIdx === null) return;
    await saveWord({
      term: tok.text,
      pinyin: tok.pinyin,
      meaning: { vi: meaning, source: "offline", addedAt: Date.now() },
      example: {
        sentence: sentenceAt(chapter.paragraphs[p], tok.start).text.trim(),
        bookId,
        bookTitle: book.title,
        chapterIndex: chapterIdx,
        chapterTitle: book.chapterTitles[chapterIdx],
        paragraph: p,
        addedAt: Date.now(),
      },
    });
    await refreshVocab();
    toast(`Đã lưu “${tok.text}” vào Sổ từ`);
  }

  async function savePhrase(p: {
    term: string;
    pinyin: string;
    meaning: string;
    source: "claude" | "sample" | "offline";
  }) {
    if (!panel || !book || chapterIdx === null) return;
    await saveWord({
      term: p.term,
      pinyin: p.pinyin,
      meaning: { vi: p.meaning, source: p.source, addedAt: Date.now() },
      example: {
        sentence: panel.sentence.text,
        bookId,
        bookTitle: book.title,
        chapterIndex: chapterIdx,
        chapterTitle: book.chapterTitles[chapterIdx],
        paragraph: panel.p,
        addedAt: Date.now(),
      },
    });
    await refreshVocab();
    toast(`Đã lưu “${p.term}” vào Sổ từ`);
  }

  async function addGlossary(
    term: string,
    vi: string,
    kind: GlossaryEntry["kind"],
  ) {
    await putGlossary({
      bookId,
      term,
      vi,
      kind,
      note: glossaryMap.get(term)?.note ?? "",
      updatedAt: Date.now(),
    });
    setGlossary(await listGlossary(bookId));
    toast(`Đã lưu thuật ngữ ${term} = ${vi}`);
  }

  // ---------- render ----------
  if (loadError) {
    return (
      <div className="page">
        <div className="notice error" role="alert">
          {loadError}
        </div>
        <button className="btn" onClick={onBack} style={{ marginTop: 12 }}>
          Về giá sách
        </button>
      </div>
    );
  }
  if (!book || !chapter || chapterIdx === null)
    return <div className="page loading">Đang mở truyện…</div>;

  const cardTok = card
    ? tokensFor(card.p).find((t) => t.start === card.s)
    : undefined;
  const cardSample = card ? sampleInfo(card.p, card.s) : null;
  const cardDict =
    cardTok && !cardSample
      ? dictEntriesFor(dict, cardTok.text, cardTok.pinyin)
      : [];
  // Character-by-character help for words the dictionary doesn't know.
  const cardChars =
    cardTok && !cardSample && !cardDict.length && !glossaryMap.has(cardTok.text)
      ? [...cardTok.text].map((c, i) => {
          const syl = cardTok.syllables[i] ?? "";
          return {
            char: c,
            pinyin: syl,
            hv: hvReady ? (hanVietSync(c, [syl]) ?? "") : "",
            vi:
              dictEntriesFor(dict, c, syl)[0]?.defs.slice(0, 2).join("; ") ??
              "",
          };
        })
      : [];
  // Character-by-character Hán Việt for known multi-character words (修炼 = 修 tu + 炼 luyện).
  const cardBreakdown =
    cardTok &&
    !cardChars.length &&
    [...cardTok.text].filter((c) => /\p{Script=Han}/u.test(c)).length > 1
      ? [...cardTok.text].map((c, i) => {
          const syl = cardTok.syllables[i] ?? "";
          return {
            char: c,
            pinyin: syl,
            hv: hvReady ? (hanVietSync(c, [syl]) ?? "") : "",
            vi: dictEntriesFor(dict, c, syl)[0]?.defs[0] ?? "",
          };
        })
      : [];
  const cardPhrases =
    card && cardTok && !cardSample
      ? phrasesAround(
          tokensFor(card.p),
          tokensFor(card.p).indexOf(cardTok),
          dict,
        ).map((ph) => ({
          text: ph.text,
          entries: dictEntriesFor(dict, ph.text),
        }))
      : [];
  const firstWordStart = (p: number) =>
    tokensFor(p).find((t) => t.word)?.start ?? -1;
  const panelRequest: AnalyzeRequest | null = panel
    ? (() => {
        const ctx = previousContext(panel.p, panel.sentence.start);
        return {
          sentence: panel.sentence.text,
          context: ctx || undefined,
          glossary: glossaryHints(panel.sentence.text + ctx),
        };
      })()
    : null;
  const panelForced: ForcedSpan[] = panel
    ? tokensFor(panel.p)
        .filter(
          (t) =>
            t.word &&
            t.start >= panel.sentence.start &&
            t.end <= panel.sentence.end,
        )
        .map((t) => ({
          start: t.start - panel.sentence.start,
          end: t.end - panel.sentence.start,
          pinyin: t.pinyin,
        }))
    : [];
  const sampleAnalysis: AnalysisResult | null =
    panel && isSample ? sampleAnalysisFor(panel.sentence.text) : null;

  return (
    <div
      className={`page${panel ? " with-panel" : ""}`}
      style={{ ["--zh-size" as string]: `${zhSize}px` }}
    >
      <div className="reader-bar">
        <button className="btn ghost" onClick={onBack}>
          ← Giá sách
        </button>
        <select
          value={chapterIdx}
          onChange={(e) => goChapter(Number(e.target.value))}
          aria-label="Chọn chương"
        >
          {book.chapterTitles.map((t, i) => (
            <option key={i} value={i}>
              {t}
            </option>
          ))}
        </select>
        <div className="reader-tools">
          <button className="btn small" onClick={() => onGlossary(bookId)}>
            Thuật ngữ
          </button>
          <button className="btn small" onClick={openReview}>
            Ôn tập chương
          </button>
          <span className="row reader-tools-right">
            <details className="menu">
              <summary className="btn small" data-testid="display-menu">
                Hiển thị
              </summary>
              <div className="menu-body">
                <label className="field">
                  Pinyin
                  <select
                    value={pyMode}
                    data-testid="py-mode"
                    onChange={(e) => {
                      const v = e.target.value as typeof pyMode;
                      setPyMode(v);
                      localStorage.setItem("tv-py-mode", v);
                    }}
                  >
                    <option value="all">Hiện cho mọi từ</option>
                    <option value="unknown">Chỉ hiện cho từ chưa biết</option>
                    <option value="none">Ẩn (bấm vào từ để xem)</option>
                  </select>
                </label>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={toneColors}
                    data-testid="tone-colors"
                    onChange={(e) => {
                      setToneColors(e.target.checked);
                      localStorage.setItem(
                        "tv-tones",
                        e.target.checked ? "1" : "0",
                      );
                    }}
                  />
                  Tô màu thanh điệu (1 đỏ · 2 cam · 3 xanh lá · 4 xanh dương ·
                  nhẹ xám)
                </label>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={markStatus}
                    data-testid="mark-status"
                    onChange={(e) => {
                      setMarkStatus(e.target.checked);
                      localStorage.setItem(
                        "tv-mark-status",
                        e.target.checked ? "1" : "0",
                      );
                    }}
                  />
                  Đánh dấu từ mới (gạch xanh) và từ đang học (nền vàng)
                </label>
              </div>
            </details>
            <button
              className="btn small"
              aria-pressed={showTr}
              title="Hiện nghĩa tiếng Việt của cả câu dưới mỗi đoạn"
              onClick={() => {
                const on = !showTr;
                // Chrome may need to download its translation pack; that has to start from a click.
                if (on) prepareTranslator().catch(() => {});
                setShowTr(on);
                localStorage.setItem("tv-show-tr", on ? "1" : "0");
              }}
              data-testid="toggle-tr"
            >
              {showTr ? "Ẩn dịch cả câu" : "Dịch cả câu"}
            </button>
            <button
              className="btn small"
              aria-pressed={showVi}
              title="Hiện nghĩa tiếng Việt ngắn dưới mỗi từ"
              onClick={() => {
                setShowVi(!showVi);
                localStorage.setItem("tv-show-vi", showVi ? "0" : "1");
              }}
              data-testid="toggle-vi"
            >
              {showVi ? "Ẩn nghĩa dưới chữ" : "Nghĩa dưới chữ"}
            </button>
            <button
              className="btn small"
              aria-label="Chữ nhỏ hơn"
              onClick={() => {
                const v = Math.max(18, zhSize - 2);
                setZhSize(v);
                localStorage.setItem("tv-zh-size", String(v));
              }}
            >
              A−
            </button>
            <button
              className="btn small"
              aria-label="Chữ lớn hơn"
              onClick={() => {
                const v = Math.min(40, zhSize + 2);
                setZhSize(v);
                localStorage.setItem("tv-zh-size", String(v));
              }}
            >
              A+
            </button>
          </span>
        </div>
      </div>

      {!status.configured && !isSample && !tipHidden && (
        <div className="notice reader-tip" style={{ marginBottom: 12 }}>
          <button
            className="tip-close"
            aria-label="Ẩn hướng dẫn"
            onClick={hideTip}
          >
            ×
          </button>
          Chế độ miễn phí: tách từ và cụm từ theo từ điển CVDICT, pinyin, nghĩa
          từng từ và ghi chú ngữ pháp tự động.{" "}
          {dict ? "" : "Đang tải từ điển… "}Bấm vào một câu (hoặc kéo chọn) rồi
          chọn “Phân tích câu” để xem dịch sát từng từ.
        </div>
      )}
      {isSample && !tipHidden && (
        <div className="notice reader-tip" style={{ marginBottom: 12 }}>
          <button
            className="tip-close"
            aria-label="Ẩn hướng dẫn"
            onClick={hideTip}
          >
            ×
          </button>
          Truyện mẫu có giải thích soạn sẵn, dùng được không cần khóa API. Rê
          chuột (hoặc chạm) vào một từ, bôi đen một câu để phân tích.
        </div>
      )}

      <div className="reading">
        <h2 className="chapter-title" lang="zh-CN">
          {chapter.title}
        </h2>
        {!isSample && !stats && (
          // Same height as the summary below, so the text does not jump when the numbers arrive.
          <div className="chapter-stats faint">
            Đang tính mức độ hiểu chương…
          </div>
        )}
        {stats && stats.words > 0 && (
          <details className="chapter-stats" data-testid="chapter-stats">
            <summary>
              {known.size === 0 && stats.knownWords === 0 ? (
                <>
                  Chưa đánh dấu từ đã biết · {stats.newUnique} từ khác nhau
                  trong chương · bấm để xem từ nên học trước
                </>
              ) : (
                <>
                  Bạn đã biết <b>{stats.knownPct}%</b> số từ của chương ·{" "}
                  {stats.newUnique} từ mới
                </>
              )}
              {stats.learningWords > 0 && (
                <> · {stats.learningWords} lượt từ đang học</>
              )}
            </summary>
            <div className="stats-body">
              <div className="meter" aria-hidden="true">
                <span
                  className="m-known"
                  style={{
                    width: `${(stats.knownWords / stats.words) * 100}%`,
                  }}
                />
                <span
                  className="m-learning"
                  style={{
                    width: `${(stats.learningWords / stats.words) * 100}%`,
                  }}
                />
              </div>
              <div className="faint">
                Từ mới theo cấp HSK:{" "}
                {[1, 2, 3, 4, 5, 6, 7, 0]
                  .filter((lv) => stats.newByLevel[lv])
                  .map(
                    (lv) =>
                      `${lv ? hskLabel(lv as 1) : "ngoài HSK"}: ${stats.newByLevel[lv]}`,
                  )
                  .join(" · ") || "không có"}
              </div>
              {stats.topNew.length > 0 && (
                <>
                  <div className="faint">
                    Từ mới gặp nhiều nhất trong chương (nên học trước khi đọc):
                  </div>
                  <ul className="top-new" data-testid="top-new">
                    {stats.topNew.map((w) => {
                      const g = glossOrGuess(
                        w.token,
                        glossFor,
                        dict,
                        lastResort,
                      );
                      const saved = vocabByTerm.has(w.term);
                      return (
                        <li key={w.term}>
                          <span className="zh" lang="zh-CN">
                            {w.term}
                          </span>
                          <span className="dict-py">{w.token.pinyin}</span>
                          <span className="tn-meaning">
                            {g ? shortVi(g.full || g.short, 50) : ""}
                          </span>
                          <span className="faint tn-meta">
                            ×{w.count}
                            {w.level ? ` · ${hskLabel(w.level)}` : ""}
                          </span>
                          <span className="tn-actions">
                            <button
                              className="btn small"
                              disabled={saved}
                              onClick={() =>
                                savePreview(
                                  w.p,
                                  w.token,
                                  g?.full || g?.short || "",
                                )
                              }
                            >
                              {saved ? "Đã lưu" : "Lưu"}
                            </button>
                            <button
                              className="btn small ghost"
                              onClick={() => setKnown([w.term], true)}
                            >
                              Đã biết
                            </button>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}
              <div className="faint">
                Muốn con số chính xác hơn? Trong Sổ từ, đánh dấu các cấp HSK bạn
                đã học là “đã biết”.
              </div>
            </div>
          </details>
        )}
        {pages.length > 1 && (
          <div className="faint">
            Trang {page + 1}/{pages.length}
          </div>
        )}
        <div
          ref={container}
          className={`reader-body py-${pyMode}${markStatus ? " mark-status" : ""}${toneColors ? " tones" : ""}`}
          data-testid="reader"
          onPointerOver={(e) => {
            if (e.pointerType !== "mouse" || dragging.current?.moved) return;
            const t = tokenFromEvent(e.target);
            if (!t) return;
            window.clearTimeout(hideTimer.current);
            setHover({ p: t.p, s: t.s });
            setCard((c) =>
              c?.pinned
                ? c
                : { p: t.p, s: t.s, e: t.e, pinned: false, kb: false },
            );
          }}
          onPointerOut={(e) => {
            if (e.pointerType !== "mouse") return;
            const to = tokenFromEvent(e.relatedTarget);
            if (!to) scheduleHide();
          }}
          onPointerDown={(e) => {
            if (e.pointerType === "mouse" && e.button !== 0) return;
            dragging.current = { x: e.clientX, y: e.clientY, moved: false };
          }}
          onPointerMove={(e) => {
            const d = dragging.current;
            if (!d || d.moved || !(e.buttons & 1)) return;
            if (Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) > 6) {
              d.moved = true; // drag selection wins over hover
              setCard((c) => (c?.pinned ? c : null));
              setHover(null);
            }
          }}
          onPointerUp={() => {
            const wasDrag = dragging.current?.moved;
            window.setTimeout(() => {
              dragging.current = null;
              if (wasDrag) checkSelection();
            }, 0);
          }}
          onPointerCancel={() => {
            dragging.current = null;
          }}
          onClick={(e) => {
            const sel = window.getSelection();
            if (
              sel &&
              !sel.isCollapsed &&
              container.current?.contains(sel.anchorNode)
            ) {
              checkSelection();
              return;
            }
            const t = tokenFromEvent(e.target);
            if (!t) {
              if (card?.pinned) closeCard(false);
              return;
            }
            setHover(null);
            if (card?.pinned && card.p === t.p && card.s === t.s)
              closeCard(false);
            else setCard({ p: t.p, s: t.s, e: t.e, pinned: true, kb: false });
          }}
          onFocus={(e) => {
            const t = tokenFromEvent(e.target);
            if (!t) return;
            setFocus({ p: t.p, s: t.s });
            if (!dragging.current && !quietFocus.current)
              setCard((c) =>
                c?.pinned && c.p === t.p && c.s === t.s
                  ? c
                  : { p: t.p, s: t.s, e: t.e, pinned: false, kb: true },
              );
          }}
          onBlur={(e) => {
            const next = e.relatedTarget as Element | null;
            if (next?.closest?.(".card") || container.current?.contains(next))
              return;
            setCard((c) => (c?.kb && !c.pinned ? null : c));
          }}
          onKeyDown={(e) => {
            const t = tokenFromEvent(e.target);
            if (!t) return;
            if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
              e.preventDefault();
              const all = Array.from(
                container.current!.querySelectorAll<HTMLElement>(".tok.w"),
              );
              const i = all.indexOf(t.el) + (e.key === "ArrowRight" ? 1 : -1);
              all[Math.max(0, Math.min(all.length - 1, i))]?.focus();
            } else if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setCard({ p: t.p, s: t.s, e: t.e, pinned: true, kb: true });
            } else if (e.key.toLowerCase() === "a") {
              openPanelFor(t.p, t.s, t.e);
            }
          }}
        >
          {pageParas.map((p) => (
            <div key={p}>
              <Paragraph
                index={p}
                tokens={tokensFor(p)}
                viFor={showVi ? viFor : undefined}
                statusFor={needStatus ? statusFor : undefined}
                toneColors={toneColors}
                focusStart={
                  focus
                    ? focus.p === p
                      ? focus.s
                      : -1
                    : p === pageParas[0]
                      ? firstWordStart(p)
                      : -1
                }
              />
              {showTr && (
                <ParagraphTranslation
                  text={chapter.paragraphs[p]}
                  fixed={
                    isSample
                      ? SAMPLE_PARAGRAPHS[p].sentences.map((s) => ({
                          start: s.start,
                          end: s.end,
                          vi: s.analysis.translationVi,
                        }))
                      : undefined
                  }
                  rough={(sp) => roughFor(p, sp)}
                  active={
                    activeSentence && activeSentence.p === p
                      ? activeSentence.start
                      : null
                  }
                  onHover={(sp) =>
                    setTrHover(sp ? { p, start: sp.start, end: sp.end } : null)
                  }
                />
              )}
            </div>
          ))}
        </div>

        {(() => {
          const pageNew = [
            ...new Set(
              pageParas.flatMap((p) =>
                tokensFor(p)
                  .filter(
                    (t) =>
                      t.word &&
                      !isNameLike(t.text) &&
                      wordStatus(t.text, statusSources) === "new",
                  )
                  .map((t) => t.text),
              ),
            ),
          ];
          if (!pageNew.length && pageKnown?.step !== "done") return null;
          return (
            <div className="page-known" data-testid="page-known">
              {pageKnown?.step === "done" ? (
                <>
                  <span>
                    Đã đánh dấu {pageKnown.terms.length} từ là đã biết.
                  </span>
                  <button
                    className="btn small ghost"
                    onClick={async () => {
                      await setKnown(pageKnown.terms, false);
                      setPageKnown(null);
                      toast("Đã hoàn tác");
                    }}
                  >
                    Hoàn tác
                  </button>
                </>
              ) : pageKnown?.step === "confirm" ? (
                <>
                  <span>
                    Đánh dấu {pageNew.length} từ mới còn lại trên trang này là
                    đã biết? Từ đã lưu (đang học) không bị đổi.
                  </span>
                  <button
                    className="btn small primary"
                    onClick={async () => {
                      await setKnown(pageNew, true);
                      setPageKnown({ step: "done", terms: pageNew });
                    }}
                  >
                    Đồng ý
                  </button>
                  <button
                    className="btn small ghost"
                    onClick={() => setPageKnown(null)}
                  >
                    Hủy
                  </button>
                </>
              ) : (
                <button
                  className="btn small ghost"
                  onClick={() => setPageKnown({ step: "confirm" })}
                  title="Như LingQ: đọc xong trang, đánh dấu những từ bạn không cần tra là đã biết"
                >
                  Tôi biết hết các từ mới còn lại trên trang ({pageNew.length})
                </button>
              )}
            </div>
          );
        })()}

        <div className="pager">
          <div className="row">
            {page > 0 ? (
              <button className="btn" onClick={() => goPage(page - 1)}>
                ← Trang trước
              </button>
            ) : chapterIdx > 0 ? (
              <button className="btn" onClick={() => goChapter(chapterIdx - 1)}>
                ← Chương trước
              </button>
            ) : null}
          </div>
          <button className="btn" onClick={openReview}>
            Ôn tập chương này
          </button>
          <div className="row">
            {page < pages.length - 1 ? (
              <button className="btn primary" onClick={() => goPage(page + 1)}>
                Trang sau →
              </button>
            ) : chapterIdx < book.chapterTitles.length - 1 ? (
              <button
                className="btn primary"
                onClick={() => goChapter(chapterIdx + 1)}
              >
                Chương sau →
              </button>
            ) : (
              <span className="faint">Hết truyện</span>
            )}
          </div>
        </div>
      </div>

      {card && cardTok && (
        <HoverCard
          key={`${card.p}:${card.s}`}
          anchorEl={() =>
            container.current?.querySelector<HTMLElement>(
              `.tok[data-p="${card.p}"][data-s="${card.s}"]`,
            ) ?? null
          }
          term={cardTok.text}
          pinyin={cardTok.pinyin}
          syllables={cardTok.syllables}
          offline={
            cardSample
              ? offlineGloss(cardTok.text, {
                  sample: cardSample,
                  glossary: glossaryMap,
                })
              : glossFor(cardTok.text)
          }
          contextual={lookups[lookupKey(card)] ?? null}
          dictEntries={cardDict}
          chars={cardChars}
          breakdown={cardBreakdown}
          isName={
            !!cardTok &&
            names.has(cardTok.text) &&
            !glossaryMap.has(cardTok.text)
          }
          phrases={cardPhrases}
          claudeConfigured={status.configured}
          authored={!!cardSample}
          pinned={card.pinned}
          saved={vocabByTerm.has(cardTok.text)}
          inGlossary={glossaryMap.has(cardTok.text)}
          focusOnOpen={card.kb}
          hsk={hsk?.get(cardTok.text)}
          status={
            isNameLike(cardTok.text)
              ? undefined
              : wordStatus(cardTok.text, statusSources)
          }
          onStrokes={() => setStrokes(cardTok.text)}
          onToggleKnown={
            isNameLike(cardTok.text)
              ? undefined
              : () => {
                  const nowKnown = !known.has(cardTok.text);
                  setKnown([cardTok.text], nowKnown);
                  toast(
                    nowKnown
                      ? `Đã đánh dấu “${cardTok.text}” là từ đã biết`
                      : `Đã bỏ đánh dấu “${cardTok.text}”`,
                  );
                }
          }
          onPin={() => setCard((c) => (c ? { ...c, pinned: true } : c))}
          onClose={() => closeCard(card.kb)}
          onSave={(meaning) => {
            const ctx = lookups[lookupKey(card)];
            const off = cardSample ? "sample" : glossFor(cardTok.text)?.source;
            saveFromCard(
              meaning,
              ctx?.status === "done"
                ? "claude"
                : off === "glossary"
                  ? "glossary"
                  : off === "sample"
                    ? "sample"
                    : off || cardDict.length
                      ? "offline"
                      : "user",
            );
          }}
          onAnalyze={() => {
            openPanelFor(card.p, card.s, card.e);
            setCard(null);
          }}
          onSpeak={async () => {
            const r = await speakWord(
              cardTok.text,
              cardTok.syllables.join(" "),
            );
            if (!r.ok) toast(r.messageVi);
          }}
          onAddGlossary={(vi, kind) => addGlossary(cardTok.text, vi, kind)}
          onRetry={() => startLookup(card, true)}
          onPointerEnter={() => window.clearTimeout(hideTimer.current)}
          onPointerLeave={() => {
            if (!card.pinned) scheduleHide();
          }}
        />
      )}

      {panel && panelRequest && (
        <SentencePanel
          request={panelRequest}
          sampleAnalysis={sampleAnalysis}
          claudeConfigured={status.configured}
          localForced={panelForced}
          terms={isSample ? [] : terms}
          offlineGlossFor={glossFor}
          dict={dict}
          lastResort={lastResort}
          onPhraseHover={(ranges) =>
            setPhraseHL(
              ranges
                ? {
                    p: panel.p,
                    ranges: ranges.map(
                      ([s, e]) =>
                        [
                          s + panel.sentence.start,
                          e + panel.sentence.start,
                        ] as Range,
                    ),
                  }
                : null,
            )
          }
          onSegments={(segs) =>
            refine(
              panel.p,
              segs
                .filter((s) => /\p{Script=Han}/u.test(s.text))
                .map((s) => ({
                  start: s.start + panel.sentence.start,
                  end: s.end + panel.sentence.start,
                  pinyin: s.pinyin || undefined,
                })),
            )
          }
          onSavePhrase={savePhrase}
          onClose={() => {
            setPanel(null);
            setPhraseHL(null);
            lastSelection.current = "";
          }}
        />
      )}

      {strokes && (
        <StrokeDialog term={strokes} onClose={() => setStrokes(null)} />
      )}
      {review && (
        <ReviewDialog
          items={review}
          onClose={() => setReview(null)}
          onDone={refreshVocab}
        />
      )}
    </div>
  );
}

/**
 * Whole-sentence Vietnamese under a paragraph, one span per source sentence so each line can be
 * matched to its sentence: hovering either one highlights the other. Uses Chrome's on-device
 * translator when available, otherwise the rough rule-based translation.
 */
function ParagraphTranslation({
  text,
  fixed,
  rough,
  active,
  onHover,
}: {
  text: string;
  fixed?: { start: number; end: number; vi: string }[];
  rough: (span: SentenceSpan) => string;
  active: number | null;
  onHover: (span: SentenceSpan | null) => void;
}) {
  const sentences = useMemo(
    () => splitSentences(text).filter((s) => /\p{Script=Han}/u.test(s.text)),
    [text],
  );
  const [mt, setMt] = useState<Record<number, string>>({});
  useEffect(() => {
    let alive = true;
    setMt({});
    if (fixed) return;
    machineTranslationState().then(async (state) => {
      if (state !== "available") return;
      for (const s of sentences) {
        try {
          const t = await translateZhVi(s.text.trim());
          if (!alive) return;
          setMt((m) => ({ ...m, [s.start]: t }));
        } catch {
          return;
        }
      }
    });
    return () => {
      alive = false;
    };
  }, [sentences, fixed]);
  const usingMt = !fixed && Object.keys(mt).length > 0;
  return (
    <p className="para-tr" data-testid="para-translation">
      {sentences.map((s, k) => {
        const vi =
          fixed?.find((f) => f.start === s.start)?.vi ??
          mt[s.start] ??
          rough(s);
        return (
          <span
            key={s.start}
            className={`tr-s${active === s.start ? " on" : ""}`}
            onPointerEnter={() => onHover(s)}
            onPointerLeave={() => onHover(null)}
            data-testid="tr-sentence"
          >
            <sup className="tr-n">{k + 1}</sup>
            {vi}{" "}
          </span>
        );
      })}
      <span className="src">
        {fixed
          ? "Soạn sẵn"
          : usingMt
            ? "Dịch máy · Chrome"
            : "Dịch thô · có thể chưa đúng"}
      </span>
    </p>
  );
}
