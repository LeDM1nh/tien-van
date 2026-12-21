import { memo, type ReactNode } from 'react';
import type { Token } from '../lib/segment';

interface Props {
  index: number;
  tokens: Token[];
  /** Start offset of the token that should be in the tab order (roving tabindex), or -1. */
  focusStart: number;
}

const OPENERS = /^[“‘「『《〈（(【〔\[]+$/;

/** One paragraph: each token is an unbreakable Chinese-over-pinyin column; punctuation sticks to the word before it. */
export const Paragraph = memo(function Paragraph({ index, tokens, focusStart }: Props) {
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
    const el = <TokenView key={t.start} p={index} t={t} focusable={t.start === focusStart} />;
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

function TokenView({ p, t, focusable }: { p: number; t: Token; focusable: boolean }) {
  if (!t.word) {
    return (
      <span className="tok punct" data-p={p} data-s={t.start} data-e={t.end}>
        <span className="hz">{t.text}</span>
        <span className="py" aria-hidden="true">
          {'\u00a0'}
        </span>
      </span>
    );
  }
  return (
    <span className="tok w" data-p={p} data-s={t.start} data-e={t.end} tabIndex={focusable ? 0 : -1} aria-label={`${t.text} ${t.pinyin}`}>
      <span className="hz">{t.text}</span>
      <span className="py" aria-hidden="true">
        {t.pinyin}
      </span>
    </span>
  );
}
