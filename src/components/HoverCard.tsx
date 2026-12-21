import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { LookupResult } from '../../shared/api';
import type { GlossaryEntry } from '../lib/db';
import type { DictEntry } from '../lib/cvdict';
import { KIND_LABEL, SOURCE_LABEL, type OfflineGloss } from '../lib/gloss';
import { shortVi } from '../lib/literal';
import { hanViet, titleCase } from '../lib/hanviet';
import { hskLabel, type HskLevel } from '../lib/hsk';
import type { WordStatus } from '../lib/progress';

export interface Contextual {
  status: 'loading' | 'done' | 'error';
  result?: LookupResult;
  error?: string;
}

interface Props {
  anchorEl: () => HTMLElement | null;
  term: string;
  pinyin: string;
  syllables: string[];
  offline: OfflineGloss | null;
  contextual: Contextual | null;
  /** CVDICT entries for the word, best reading first. */
  dictEntries: DictEntry[];
  /** Longer dictionary phrases that include the word, e.g. 修炼成仙 around 修炼. */
  phrases: { text: string; entries: DictEntry[] }[];
  /** Per-character help when the dictionary doesn't know the word. */
  chars: { char: string; pinyin: string; hv: string; vi: string }[];
  /** Hán Việt and meaning of each character of a known multi-character word. */
  breakdown?: { char: string; pinyin: string; hv: string; vi: string }[];
  /** The word was recognised as a likely name. */
  isName: boolean;
  claudeConfigured: boolean;
  authored: boolean;
  pinned: boolean;
  saved: boolean;
  inGlossary: boolean;
  focusOnOpen: boolean;
  /** HSK 3.0 level of the word, if it is on the syllabus. */
  hsk?: HskLevel;
  status?: WordStatus;
  onToggleKnown?: () => void;
  onStrokes?: () => void;
  onPin: () => void;
  onClose: () => void;
  onSave: (meaning: string) => void;
  onAnalyze: () => void;
  onSpeak: () => void;
  onAddGlossary: (vi: string, kind: GlossaryEntry['kind']) => void;
  onRetry: () => void;
  onPointerEnter: () => void;
  onPointerLeave: () => void;
}

export function HoverCard(props: Props) {
  const { term, pinyin, syllables, offline, contextual, pinned } = props;
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const [hv, setHv] = useState('');
  const [ownMeaning, setOwnMeaning] = useState('');
  const [glossForm, setGlossForm] = useState<{ vi: string; kind: GlossaryEntry['kind'] } | null>(null);

  useEffect(() => {
    let alive = true;
    setHv('');
    hanViet(term, syllables).then((r) => alive && setHv(r));
    return () => {
      alive = false;
    };
  }, [term, syllables.join(' ')]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setGlossForm(null);
    setOwnMeaning('');
  }, [term]);

  // Anchor near the word: below if there is room, otherwise above. Follow scrolling.
  useLayoutEffect(() => {
    const place = () => {
      const a = props.anchorEl();
      const card = ref.current;
      if (!a || !card) return;
      const r = a.getBoundingClientRect();
      const ch = card.offsetHeight;
      const cw = card.offsetWidth;
      const gap = 6;
      let top = r.bottom + gap;
      if (top + ch > window.innerHeight - 8 && r.top - gap - ch > 8) top = r.top - gap - ch;
      const left = Math.max(8, Math.min(r.left + r.width / 2 - cw / 2, window.innerWidth - cw - 8));
      setPos((prev) => (prev && Math.abs(prev.left - left) < 0.5 && Math.abs(prev.top - top) < 0.5 ? prev : { left, top }));
    };
    place();
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => {
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
    };
  });

  useEffect(() => {
    if (pinned && props.focusOnOpen) ref.current?.focus();
  }, [pinned, props.focusOnOpen]);

  const ctx = contextual?.status === 'done' ? contextual.result : undefined;
  const dictMeaning = props.dictEntries[0]?.defs.slice(0, 3).join('; ') ?? '';
  const meaningForSave = ctx?.meaningVi || offline?.vi || dictMeaning || ownMeaning.trim();
  const shownPinyin = ctx?.pinyin || pinyin;

  return (
    <div
      ref={ref}
      className="card"
      role="dialog"
      aria-label={`Nghĩa của ${term}`}
      tabIndex={-1}
      // Until pinned, the card lets the pointer pass through so it never blocks reading the next line.
      style={{ ...(pos ? { left: pos.left, top: pos.top } : { left: -9999, top: 0 }), pointerEvents: pinned ? 'auto' : 'none' }}
      onPointerEnter={props.onPointerEnter}
      onPointerLeave={props.onPointerLeave}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          props.onClose();
        }
      }}
      data-testid="hover-card"
    >
      {pinned && (
        <button className="close" aria-label="Đóng" onClick={props.onClose}>
          ×
        </button>
      )}
      <div className="term" lang="zh-CN">
        {term}
      </div>
      <div className="pinyin">
        {shownPinyin}
        {props.hsk && (
          <span className="hsk-badge" data-testid="hsk-badge" title="Cấp độ trong đề cương HSK 3.0">
            {hskLabel(props.hsk)}
          </span>
        )}
        {props.status && props.status !== 'new' && <span className={`status-badge st-${props.status}`}>{props.status === 'known' ? 'đã biết' : 'đang học'}</span>}
      </div>
      {hv && <div className="hv">Hán Việt: {hv}</div>}

      {offline && offline.vi && (
        <div className="meaning" data-testid="offline-gloss">
          <span className="src">{SOURCE_LABEL[offline.source]}</span>
          {offline.vi}
          {offline.role && <div className="role">{offline.role}</div>}
        </div>
      )}

      {!props.authored && props.dictEntries.length > 0 && (
        <div className="meaning dict" data-testid="dict-gloss">
          <span className="src">{SOURCE_LABEL.cvdict}</span>
          {props.dictEntries.slice(0, 2).map((e, i) => (
            <div key={i} className="dict-entry">
              {props.dictEntries.length > 1 && <span className="dict-py">{e.pinyin}</span>}
              {e.defs.slice(0, 4).join('; ')}
            </div>
          ))}
        </div>
      )}

      {props.breakdown && props.breakdown.length > 1 && props.breakdown.some((c) => c.hv) && (
        <div className="breakdown" data-testid="char-breakdown" title="Âm Hán Việt và nghĩa của từng chữ">
          {props.breakdown.map((c, i) => (
            <span key={i} className="bd-char">
              <span className="zh" lang="zh-CN">
                {c.char}
              </span>{' '}
              <b>{titleCase(c.hv)}</b>
              {c.vi && <span className="faint"> {shortVi(c.vi, 18)}</span>}
            </span>
          ))}
        </div>
      )}

      {!props.authored && props.phrases.length > 0 && (
        <div className="section" data-testid="phrases-around">
          <div className="faint">Cụm từ có chứa từ này</div>
          {props.phrases.map((ph) => (
            <div key={ph.text} className="phrase-hit">
              <span lang="zh-CN" className="zh">
                {ph.text}
              </span>{' '}
              <span className="dict-py">{ph.entries[0]?.pinyin}</span> {shortVi(ph.entries[0]?.defs.join('; ') ?? '', 60)}
            </div>
          ))}
        </div>
      )}

      {!props.authored && props.chars.length > 0 && (
        <div className="section" data-testid="unknown-word">
          {!props.isName && <div className="faint">Từ này chưa có trong từ điển. Nghĩa từng chữ (đoán):</div>}
          {props.isName && <div className="faint">Tên riêng thường đọc theo âm Hán Việt. Nghĩa từng chữ:</div>}
          {props.chars.map((c, i) => (
            <div key={i} className="char-row">
              <span className="zh" lang="zh-CN">
                {c.char}
              </span>{' '}
              <span className="dict-py">{c.pinyin}</span>
              {c.hv && <b>{titleCase(c.hv)}</b>}
              {c.vi && <span> · {shortVi(c.vi, 40)}</span>}
            </div>
          ))}
          <div className="ext-links">
            <a href={`https://hvdic.thivien.net/whv/${encodeURIComponent(term)}`} target="_blank" rel="noreferrer">
              Tra Hán Việt (thivien)
            </a>
            <a href={`https://translate.google.com/?sl=zh-CN&tl=vi&op=translate&text=${encodeURIComponent(term)}`} target="_blank" rel="noreferrer">
              Google Dịch
            </a>
          </div>
          <div className="faint">{pinned ? 'Biết nghĩa rồi? Bấm “+ Thuật ngữ” để lưu cách gọi của bạn cho cả truyện.' : 'Bấm để ghim thẻ, rồi “+ Thuật ngữ” để tự thêm nghĩa.'}</div>
        </div>
      )}

      {!props.authored && props.claudeConfigured && (
        <div className="section" data-testid="contextual">
          {!contextual ? (
            <div className="faint">{pinned ? 'Đang chuẩn bị tra cứu…' : 'Giữ chuột hoặc bấm để tra theo ngữ cảnh.'}</div>
          ) : contextual.status === 'loading' ? (
            <div className="loading">AI đang tra theo ngữ cảnh…</div>
          ) : contextual.status === 'error' ? (
            <div>
              <div className="faint">{contextual.error}</div>
              <button className="btn small" onClick={props.onRetry}>
                Thử lại
              </button>
            </div>
          ) : (
            ctx && (
              <div className="meaning">
                <span className="src claude">{SOURCE_LABEL.claude}</span>
                {ctx.meaningVi}
                {ctx.roleVi && <div className="role">{ctx.roleVi}</div>}
              </div>
            )
          )}
        </div>
      )}

      {pinned && !meaningForSave && (
        <div className="section">
          <label className="field">
            Tự ghi nghĩa để lưu
            <input value={ownMeaning} onChange={(e) => setOwnMeaning(e.target.value)} placeholder="ví dụ: tu luyện" />
          </label>
        </div>
      )}

      {glossForm && (
        <div className="section" style={{ display: 'grid', gap: 6 }}>
          <label className="field">
            Cách gọi tiếng Việt bạn muốn dùng
            <input autoFocus value={glossForm.vi} onChange={(e) => setGlossForm({ ...glossForm, vi: e.target.value })} />
          </label>
          <label className="field">
            Loại
            <select value={glossForm.kind} onChange={(e) => setGlossForm({ ...glossForm, kind: e.target.value as GlossaryEntry['kind'] })}>
              {Object.entries(KIND_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <div className="row">
            <button
              className="btn small primary"
              disabled={!glossForm.vi.trim()}
              onClick={() => {
                props.onAddGlossary(glossForm.vi.trim(), glossForm.kind);
                setGlossForm(null);
              }}
            >
              Lưu thuật ngữ
            </button>
            <button className="btn small ghost" onClick={() => setGlossForm(null)}>
              Hủy
            </button>
          </div>
        </div>
      )}

      {!pinned && <div className="faint" style={{ marginTop: 8 }}>Bấm (hoặc Enter) để ghim thẻ: Lưu từ · Phân tích câu · Nghe</div>}
      {pinned && (
      <div className="actions">
        <button className="btn small primary" onClick={() => (meaningForSave ? props.onSave(meaningForSave) : props.onPin())}>
          {props.saved ? 'Lưu từ ✓' : 'Lưu từ'}
        </button>
        <button className="btn small" onClick={props.onAnalyze}>
          Phân tích câu
        </button>
        <button className="btn small" onClick={props.onSpeak} aria-label="Nghe phát âm">
          Nghe
        </button>
        {props.onStrokes && (
          <button className="btn small" onClick={props.onStrokes} data-testid="open-strokes" title="Thứ tự nét và tập viết (cần mạng)">
            Nét viết
          </button>
        )}
        {props.onToggleKnown && (
          <button className="btn small" onClick={props.onToggleKnown} aria-pressed={props.status === 'known'} data-testid="toggle-known" title="Từ đã biết sẽ không hiện pinyin (nếu bật chế độ đó) và được tính vào phần trăm hiểu chương">
            {props.status === 'known' ? 'Đã biết ✓' : 'Đã biết'}
          </button>
        )}
        {!glossForm && (
          <button
            className="btn small ghost"
            onClick={() => {
              if (!pinned) props.onPin();
              setGlossForm({
                vi: ctx?.meaningVi?.split(/[,;(（]/)[0].trim() || (props.isName || !meaningForSave ? titleCase(hv) : meaningForSave.split(/[;,]/)[0].trim()) || '',
                kind: props.isName || !meaningForSave ? 'name' : 'other',
              });
            }}
          >
            {props.inGlossary ? 'Sửa thuật ngữ' : '+ Thuật ngữ'}
          </button>
        )}
      </div>
      )}
    </div>
  );
}
