import { useEffect, useRef, useState } from 'react';
import { setReview, type ReviewItem } from '../lib/vocab';

interface Props {
  items: ReviewItem[];
  onClose: () => void;
  onDone: () => void;
}

function highlight(sentence: string, term: string) {
  const parts = term.split('…').filter(Boolean);
  const first = parts[0] ?? term;
  const i = sentence.indexOf(first);
  if (i < 0) return sentence;
  return (
    <>
      {sentence.slice(0, i)}
      <mark>{first}</mark>
      {sentence.slice(i + first.length)}
    </>
  );
}

export function ReviewDialog({ items, onClose, onDone }: Props) {
  const [idx, setIdx] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [again, setAgain] = useState<ReviewItem[]>([]);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus(), []);

  const queue = [...items, ...again];
  const item = queue[idx];

  async function answer(remembered: boolean) {
    if (item.vocabId) await setReview(item.vocabId, remembered);
    if (!remembered && again.length < 5) setAgain((a) => [...a, item]);
    setRevealed(false);
    setIdx((i) => i + 1);
  }

  return (
    <div className="overlay" onClick={onClose}>
      <div
        className="review"
        role="dialog"
        aria-modal="true"
        aria-label="Ôn tập chương"
        tabIndex={-1}
        ref={ref}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === 'Escape' && onClose()}
        data-testid="review"
      >
        {items.length === 0 ? (
          <>
            <p>Chưa có từ nào để ôn trong chương này.</p>
            <p className="faint">Lưu từ khi đọc, hoặc tra một từ từ 2 lần trở lên, rồi quay lại đây.</p>
            <button className="btn" onClick={onClose}>
              Đóng
            </button>
          </>
        ) : !item ? (
          <>
            <p>
              <strong>Xong lượt ôn!</strong> Bạn đã ôn {items.length} từ của chương này.
            </p>
            <button
              className="btn primary"
              onClick={() => {
                onDone();
                onClose();
              }}
            >
              Đóng
            </button>
          </>
        ) : (
          <>
            <div className="faint">
              Từ {Math.min(idx + 1, queue.length)}/{queue.length} · {item.reason === 'saved' ? 'đã lưu' : 'tra nhiều lần'}
            </div>
            <div className="sentence" lang="zh-CN">
              {highlight(item.sentence, item.term)}
            </div>
            <div style={{ fontFamily: 'var(--zh-font)', fontSize: 28 }} lang="zh-CN">
              {item.term}
            </div>
            {!revealed ? (
              <>
                <p className="faint">Thử nhớ nghĩa của từ này trong câu, rồi bấm hiện nghĩa.</p>
                <button className="btn primary" onClick={() => setRevealed(true)} autoFocus>
                  Hiện nghĩa
                </button>
              </>
            ) : (
              <>
                <div className="answer">
                  <div style={{ color: 'var(--jade)' }}>{item.pinyin}</div>
                  <div>{item.meaning || 'Chưa có nghĩa đã lưu.'}</div>
                </div>
                <div className="row">
                  <button className="btn" onClick={() => answer(false)}>
                    Ôn lại
                  </button>
                  <button className="btn primary" onClick={() => answer(true)} autoFocus>
                    Đã nhớ
                  </button>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
