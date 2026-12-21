import { memo, type ReactNode } from 'react';
import { toneOf, type WordStatus } from '../lib/progress';
import { joinSyllables, type Token } from '../lib/segment';

interface Props {
  index: number;
  tokens: Token[];
  /** Start offset of the token that should be in the tab order (roving tabindex), or -1. */
  focusStart: number;
  /** Short Vietnamese meaning shown under each word (the "nghĩa dưới chữ" mode). */
  viFor?: (t: Token) => string | undefined;
  /** Learning status of each word, for pinyin hiding and status colours. */
  statusFor?: (t: Token) => WordStatus | undefined;
  /** Colour pinyin syllables by tone. */
  toneColors?: boolean;
}

const OPENERS = /^[“‘「『《〈（(【〔\[]+$/;

/** One paragraph: each token is an unbreakable Chinese-over-pinyin column; punctuation sticks to the word before it. */
export const Paragraph = memo(function Paragraph({ index, tokens, focusStart, viFor, statusFor, toneColors }: Props) {
  const groups: ReactNode[] = [];
  let pending: ReactNode[] = [];
  const flush = (key: string) => {
    if (pending.length === 1) groups.push(pending[0]);
    else if (pending.length > 1)
      groups.push(
        <span className="nb" key={`g${key}`}>
          {pending}
        </span>,
      );
    pending = [];
  };
  let opener = false;
  tokens.forEach((t, i) => {
    const el = (
      <TokenView
        key={t.start}
        p={index}
        t={t}
        focusable={t.start === focusStart}
        vi={viFor ? (t.word ? viFor(t) ?? '' : '') : undefined}
        status={t.word ? statusFor?.(t) : undefined}
        toneColors={toneColors}
      />
    );
    const isSpace = !t.word && !t.text.trim();
    if (t.word) {
      if (!opener) flush(String(i));
      pending.push(el);
      opener = false;
    } else if (isSpace) {
      flush(String(i));
      groups.push(el);
      opener = false;
    } else if (OPENERS.test(t.text)) {
      if (!opener) flush(String(i));
      pending.push(el); // opening quote/bracket sticks to the next word
      opener = true;
    } else {
      pending.push(el); // closing punctuation sticks to the previous word
    }
  });
  flush('end');
  return (
    <p className="para" data-p={index} lang="zh-CN">
      {groups}
    </p>
  );
});

/** Pinyin with one span per syllable, coloured by tone (Pleco/Zhongwen colours via CSS classes). */
function PinyinView({ t, toneColors }: { t: Token; toneColors?: boolean }) {
  const syl = t.syllables.filter(Boolean);
  if (!toneColors || !syl.length || joinSyllables(syl) !== t.pinyin) return <>{t.pinyin}</>;
  return (
    <>
      {syl.map((s, i) => (
        <span key={i} className={`tone${toneOf(s)}`}>
          {i > 0 && /^[aeoāáǎàēéěèōóǒò]/.test(s) ? `'${s}` : s}
        </span>
      ))}
    </>
  );
}

function TokenView({ p, t, focusable, vi, status, toneColors }: { p: number; t: Token; focusable: boolean; vi?: string; status?: WordStatus; toneColors?: boolean }) {
  if (!t.word) {
    return (
      <span className="tok punct" data-p={p} data-s={t.start} data-e={t.end}>
        <span className="hz">{t.text}</span>
        <span className="py" aria-hidden="true">
          {'\u00a0'}
        </span>
        {vi !== undefined && <span className="vi" aria-hidden="true" />}
      </span>
    );
  }
  return (
    <span
      className={`tok w${status ? ` st-${status}` : ''}`}
      data-p={p}
      data-s={t.start}
      data-e={t.end}
      tabIndex={focusable ? 0 : -1}
      aria-label={`${t.text} ${t.pinyin}`}
    >
      <span className="hz">{t.text}</span>
      <span className="py" aria-hidden="true">
        <PinyinView t={t} toneColors={toneColors} />
      </span>
      {vi !== undefined && (
        <span className="vi" aria-hidden="true">
          {vi}
        </span>
      )}
    </span>
  );
}
