import { useEffect, useMemo, useRef, useState } from 'react';
import type { AnalysisPhrase, AnalysisResult, AnalyzeRequest, Range } from '../../shared/api';
import { analyze, ApiFailure } from '../lib/api';
import type { Dictionary } from '../lib/cvdict';
import { SOURCE_LABEL, type OfflineGloss } from '../lib/gloss';
import { grammarNotes } from '../lib/grammar';
import { hanViet } from '../lib/hanviet';
import { literalParts, type LastResort, type LiteralPart } from '../lib/literal';
import { BASIC_POS, getPos, loadPos, type PosTable } from '../lib/pos';
import { analyzeStructure } from '../lib/structure';
import { machineTranslationState, prepareTranslator, translateZhVi, type MtState } from '../lib/translate';
import { StructureView } from './StructureView';
import { segmentParagraph, type ForcedSpan, type Token } from '../lib/segment';
import { speakMandarin } from '../lib/speech';

interface Props {
  request: AnalyzeRequest;
  sampleAnalysis: AnalysisResult | null;
  claudeConfigured: boolean;
  /** Local spans for the sentence (glossary terms, earlier refinements), sentence-relative. */
  localForced: ForcedSpan[];
  terms: string[];
  offlineGlossFor: (term: string) => OfflineGloss | null;
  dict: Dictionary | null;
  lastResort?: LastResort;
  onPhraseHover: (ranges: Range[] | null) => void;
  onSegments: (segments: NonNullable<AnalysisResult['segments']>) => void;
  onSavePhrase: (p: { term: string; pinyin: string; meaning: string; source: 'claude' | 'sample' | 'offline' }) => void;
  onClose: () => void;
}

type State =
  | { kind: 'loading' }
  | { kind: 'done'; analysis: AnalysisResult; source: 'sample' | 'claude' }
  | { kind: 'offline' }
  | { kind: 'error'; message: string };

export function SentencePanel(props: Props) {
  const { request, sampleAnalysis, claudeConfigured } = props;
  const sentence = request.sentence;
  const [state, setState] = useState<State>(() =>
    sampleAnalysis ? { kind: 'done', analysis: sampleAnalysis, source: 'sample' } : claudeConfigured ? { kind: 'loading' } : { kind: 'offline' },
  );
  const [active, setActive] = useState<number | null>(null);
  const [speech, setSpeech] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const panelRef = useRef<HTMLElement>(null);
  const onSegments = useRef(props.onSegments);
  onSegments.current = props.onSegments;

  useEffect(() => {
    let alive = true;
    setActive(null);
    if (sampleAnalysis) {
      setState({ kind: 'done', analysis: sampleAnalysis, source: 'sample' });
      return;
    }
    if (!claudeConfigured) {
      setState({ kind: 'offline' });
      return;
    }
    setState({ kind: 'loading' });
    analyze(request)
      .then((analysis) => {
        if (!alive) return;
        setState({ kind: 'done', analysis, source: 'claude' });
        if (analysis.segments) onSegments.current(analysis.segments);
      })
      .catch((e: unknown) => {
        if (!alive) return;
        setState({ kind: 'error', message: e instanceof ApiFailure ? e.messageVi : 'Không phân tích được câu này. Hãy thử lại.' });
      });
    return () => {
      alive = false;
    };
  }, [JSON.stringify(request), sampleAnalysis, claudeConfigured, attempt]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    panelRef.current?.focus();
  }, [sentence]);

  const analysis = state.kind === 'done' ? state.analysis : null;
  const tokens: Token[] = useMemo(() => {
    const forced = analysis?.segments
      ? analysis.segments.filter((s) => /\p{Script=Han}/u.test(s.text)).map((s) => ({ start: s.start, end: s.end, pinyin: s.pinyin || undefined }))
      : props.localForced;
    return segmentParagraph(sentence, { forced, terms: props.terms, dict: state.kind === 'done' && state.source === 'sample' ? undefined : props.dict ?? undefined });
  }, [sentence, analysis, props.localForced, props.terms, props.dict, state]);

  const literal = useMemo(() => literalParts(tokens, props.offlineGlossFor, props.dict, props.lastResort), [tokens, props.offlineGlossFor, props.dict, props.lastResort]);
  const rules = useMemo(() => grammarNotes(sentence, tokens), [sentence, tokens]);
  const [pos, setPos] = useState<PosTable | null>(() => getPos());
  useEffect(() => {
    if (!pos) loadPos().then((p) => p && setPos(p));
  }, [pos]);
  const structure = useMemo(
    () => analyzeStructure(tokens, { pos: pos ?? BASIC_POS, offline: props.offlineGlossFor, dict: props.dict, lastResort: props.lastResort }),
    [tokens, pos, props.offlineGlossFor, props.dict, props.lastResort],
  );
  const [hv, setHv] = useState('');
  useEffect(() => {
    let alive = true;
    Promise.all(tokens.filter((t) => t.word).map((t) => hanViet(t.text, t.syllables))).then((parts) => alive && setHv(parts.filter(Boolean).join(' ')));
    return () => {
      alive = false;
    };
  }, [tokens]);
  const [ruleActive, setRuleActive] = useState<number | null>(null);
  const setRule = (i: number | null) => {
    setRuleActive(i);
    setActive(null);
    props.onPhraseHover(i !== null ? rules[i].ranges : null);
  };

  const activeRanges =
    active !== null && analysis ? analysis.phrases[active]?.ranges ?? null : ruleActive !== null ? rules[ruleActive]?.ranges ?? null : null;
  const setPhrase = (i: number | null) => {
    setActive(i);
    props.onPhraseHover(i !== null && analysis ? analysis.phrases[i].ranges : null);
  };

  async function speak(slow: boolean) {
    setSpeech(null);
    const r = await speakMandarin(sentence, slow);
    if (!r.ok) setSpeech(r.messageVi);
  }

  return (
    <aside
      className="panel"
      ref={panelRef}
      tabIndex={-1}
      aria-label="Phân tích câu"
      data-testid="sentence-panel"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          props.onClose();
        }
      }}
    >
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <strong>Phân tích câu</strong>
        <button className="btn small ghost" onClick={props.onClose} aria-label="Đóng bảng phân tích">
          Đóng ✕
        </button>
      </div>

      <h2>Câu gốc</h2>
      <p className="para source" lang="zh-CN" data-testid="panel-source">
        {tokens.map((t) => {
          const hl = activeRanges?.some(([s, e]) => t.start < e && s < t.end);
          return (
            <span key={t.start} className={`tok${t.word ? '' : ' punct'}${hl ? ' phr' : ''}`}>
              <span className="hz">{t.text}</span>
              <span className="py">{t.word ? t.pinyin : '\u00a0'}</span>
            </span>
          );
        })}
      </p>
      <div className="row">
        <button className="btn small" onClick={() => speak(false)}>
          Nghe
        </button>
        <button className="btn small" onClick={() => speak(true)}>
          Nghe chậm
        </button>
        {speech && (
          <span className="faint" role="status">
            {speech}
          </span>
        )}
      </div>

      <WholeSentence sentence={sentence} rough={structure.roughVi} aiTranslation={analysis?.translationVi ?? null} />

      <h2>
        Cấu trúc câu <span className="src">Tự động</span>
      </h2>
      <StructureView structure={structure} onHighlight={(ranges) => props.onPhraseHover(ranges)} />

      <LiteralView parts={literal} hv={hv} />

      {state.kind === 'loading' && <p className="loading">AI đang phân tích câu…</p>}
      {state.kind === 'error' && (
        <div className="notice error" role="alert" style={{ marginTop: 12 }}>
          {state.message}
          <div style={{ marginTop: 6 }}>
            <button className="btn small" onClick={() => setAttempt((a) => a + 1)}>
              Thử lại
            </button>
          </div>
        </div>
      )}
      {(state.kind === 'offline' || state.kind === 'error' || (analysis && analysis.notes.length === 0)) && rules.length > 0 && (
        <>
          <h2>
            Ngữ pháp trong câu <span className="src">Tự động</span>
          </h2>
          {rules.map((n, i) => (
            <div
              className={`note rule${ruleActive === i ? ' active' : ''}`}
              key={n.id}
              tabIndex={0}
              onPointerEnter={() => setRule(i)}
              onPointerLeave={() => setRule(null)}
              onFocus={() => setRule(i)}
              onBlur={() => setRule(null)}
              data-testid="grammar-note"
            >
              <b>{n.titleVi}</b>
              {n.bodyVi}
            </div>
          ))}
        </>
      )}
      {(state.kind === 'offline' || state.kind === 'error') && <WordList parts={literal} onSave={props.onSavePhrase} />}

      {analysis && (
        <>
          <h2>
            Bản dịch <span className={`src${state.kind === 'done' && state.source === 'claude' ? ' claude' : ''}`}>{state.kind === 'done' ? SOURCE_LABEL[state.source] : ''}</span>
          </h2>
          <p className="translation" data-testid="translation">
            {analysis.translationVi}
          </p>

          <h2>Thành phần câu</h2>
          <ol className="phrases">
            {analysis.phrases.map((p, i) => (
              <PhraseRow
                key={i}
                phrase={p}
                active={active === i}
                onEnter={() => setPhrase(i)}
                onLeave={() => setPhrase(null)}
                onSave={() =>
                  props.onSavePhrase({
                    term: p.text,
                    pinyin: p.pinyin,
                    meaning: p.glossVi,
                    source: state.kind === 'done' ? state.source : 'claude',
                  })
                }
              />
            ))}
          </ol>

          {analysis.notes.length > 0 && (
            <>
              <h2>Ghi chú ngữ pháp</h2>
              {analysis.notes.map((n, i) => (
                <div className="note" key={i}>
                  <b>{n.titleVi}</b>
                  {n.bodyVi}
                </div>
              ))}
            </>
          )}
        </>
      )}
    </aside>
  );
}

function PhraseRow({ phrase, active, onEnter, onLeave, onSave }: { phrase: AnalysisPhrase; active: boolean; onEnter: () => void; onLeave: () => void; onSave: () => void }) {
  return (
    <li
      className={`phrase${active ? ' active' : ''}`}
      tabIndex={0}
      onPointerEnter={onEnter}
      onPointerLeave={onLeave}
      onFocus={onEnter}
      onBlur={onLeave}
      data-testid="phrase"
    >
      <span className="zh" lang="zh-CN">
        {phrase.text}
      </span>
      <span className="label">{phrase.labelVi}</span>
      <button
        className="btn small"
        onClick={(e) => {
          e.stopPropagation();
          onSave();
        }}
        aria-label={`Lưu ${phrase.text} vào sổ từ`}
      >
        Lưu
      </button>
      <span className="meta">
        <span className="p">{phrase.pinyin}</span> · {phrase.glossVi}
      </span>
    </li>
  );
}

function WholeSentence({ sentence, rough, aiTranslation }: { sentence: string; rough: string; aiTranslation: string | null }) {
  const [mt, setMt] = useState<MtState | null>(null);
  const [text, setText] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setText(null);
    machineTranslationState().then((s) => {
      if (!alive) return;
      setMt(s);
      if (s === 'available') translateZhVi(sentence).then((t) => alive && setText(t), () => {});
    });
    return () => {
      alive = false;
    };
  }, [sentence]);

  async function download() {
    setBusy('Đang tải gói dịch Trung → Việt của Chrome…');
    try {
      await prepareTranslator((f) => setBusy(`Đang tải gói dịch… ${Math.round(f * 100)}%`));
      setMt('available');
      setText(await translateZhVi(sentence));
      setBusy(null);
    } catch {
      setBusy('Chrome không tải được gói dịch này.');
    }
  }

  return (
    <div className="whole" data-testid="whole-sentence">
      <h2>Nghĩa cả câu</h2>
      {text && (
        <p className="translation" data-testid="mt-translation">
          {text} <span className="src">Dịch máy · Chrome trên thiết bị</span>
        </p>
      )}
      {!text && (mt === 'downloadable' || mt === 'downloading') && (
        <p>
          <button className="btn small" onClick={download} disabled={!!busy}>
            Dịch cả câu bằng Chrome (miễn phí, tải gói ngôn ngữ một lần)
          </button>{' '}
          {busy && <span className="faint">{busy}</span>}
        </p>
      )}
      {!aiTranslation && (
        <p className="rough" data-testid="rough-translation">
          {rough} <span className="src">Dịch thô · tự sắp xếp, có thể chưa đúng</span>
        </p>
      )}
      {mt === 'unsupported' && !aiTranslation && (
        <p className="faint">Trình duyệt này chưa có bộ dịch tích hợp. Trên Chrome máy tính, bản dịch máy tự nhiên hơn sẽ hiện ở đây.</p>
      )}
    </div>
  );
}

function LiteralView({ parts, hv }: { parts: LiteralPart[]; hv: string }) {
  if (!parts.length) return null;
  return (
    <>
      <h2>
        Dịch sát từng từ <span className="src">Từ điển · không theo ngữ cảnh</span>
      </h2>
      <div className="literal" data-testid="literal">
        {parts.map((p) => (
          <span className="lit" key={p.token.start}>
            <span className="zh" lang="zh-CN">
              {p.token.text}
            </span>
            <span className="vi">{p.gloss?.short ?? '?'}</span>
          </span>
        ))}
      </div>
      <p className="literal-line" data-testid="literal-line">
        {parts.map((p) => p.gloss?.short.replace(/^\[(.*)\]$/, '($1)') ?? p.token.text).join(' ')}
      </p>
      {hv && (
        <p className="faint" data-testid="hanviet-line">
          Âm Hán Việt: {hv}
        </p>
      )}
      <p className="faint">Đây là nghĩa ghép theo trật tự tiếng Trung. Hãy đọc kèm ghi chú ngữ pháp để sắp lại cho đúng câu tiếng Việt.</p>
    </>
  );
}

function WordList({ parts, onSave }: { parts: LiteralPart[]; onSave: Props['onSavePhrase'] }) {
  return (
    <>
      <h2>Nghĩa từng từ</h2>
      <ol className="phrases">
        {parts.map(({ token: t, gloss: g }) => (
          <li className="phrase" key={t.start}>
            <span className="zh" lang="zh-CN">
              {t.text}
            </span>
            <span className="label">{g ? SOURCE_LABEL[g.source] : 'chưa có nghĩa'}</span>
            {g ? (
              <button className="btn small" onClick={() => onSave({ term: t.text, pinyin: t.pinyin, meaning: g.full, source: 'offline' })} aria-label={`Lưu ${t.text} vào sổ từ`}>
                Lưu
              </button>
            ) : (
              <span />
            )}
            <span className="meta">
              <span className="p">{t.pinyin}</span>
              {g ? ` · ${g.full}` : ''}
            </span>
          </li>
        ))}
      </ol>
    </>
  );
}
