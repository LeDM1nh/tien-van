import { useEffect, useRef, useState } from 'react';
import { GRADE_LABEL, previewIntervals, type Grade4 } from '../lib/srs';
import { rateWord, type ReviewItem } from '../lib/vocab';

interface Props {
  items: ReviewItem[];
  title?: string;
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

const REASON: Record<ReviewItem['reason'], string> = { saved: 'đã lưu', 'looked-up': 'tra nhiều lần', due: 'đến hạn ôn', new: 'từ mới' };

export function ReviewDialog({ items, title = 'Ôn tập chương', onClose, onDone }: Props) {
  const [idx, setIdx] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [again, setAgain] = useState<ReviewItem[]>([]);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus(), []);

  const queue = [...items, ...again];
  const item = queue[idx];

  const [srsById, setSrsById] = useState<Record<string, ReviewItem['srs']>>({});
  const currentSrs = item?.vocabId ? (srsById[item.vocabId] !== undefined ? srsById[item.vocabId] : item.srs) : null;
  const intervals = item?.vocabId ? previewIntervals(currentSrs) : null;

  async function answer(grade: Grade4) {
    if (item.vocabId) {
      const updated = await rateWord(item.vocabId, grade);
      if (updated) setSrsById((m) => ({ ...m, [item.vocabId!]: updated.srs ?? null }));
    }
    // Forgotten words come back once more at the end of this session.
    if (grade === 1 && again.length < 10) setAgain((a) => [...a, item]);
    setRevealed(false);
    setIdx((i) => i + 1);
  }

  return (
    <div className="overlay" onClick={onClose}>
      <div
        className="review"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        ref={ref}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose();
          else if (item && revealed && ['1', '2', '3', '4'].includes(e.key)) answer(Number(e.key) as Grade4);
          else if (item && !revealed && (e.key === ' ' || e.key === 'Enter') && e.target === e.currentTarget) {
            e.preventDefault();
            setRevealed(true);
          }
        }}
        data-testid="review"
      >
        {items.length === 0 ? (
          <>
            <p>{title === 'Ôn tập chương' ? 'Chưa có từ nào để ôn trong chương này.' : 'Hôm nay không có từ nào đến hạn ôn.'}</p>
            <p className="faint">Lưu từ khi đọc{title === 'Ôn tập chương' ? ', hoặc tra một từ từ 2 lần trở lên' : ''}, rồi quay lại đây.</p>
            <button className="btn" onClick={onClose}>
              Đóng
            </button>
          </>
        ) : !item ? (
          <>
            <p>
              <strong>Xong lượt ôn!</strong> Bạn đã ôn {items.length} từ. Lịch ôn tiếp theo đã được lưu trong Sổ từ.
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
              Từ {Math.min(idx + 1, queue.length)}/{queue.length} · {REASON[item.reason]}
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
                <div className="row grades">
                  {([1, 2, 3, 4] as Grade4[]).map((g) => (
                    <button key={g} className={`btn grade g${g}${g === 3 ? ' primary' : ''}`} onClick={() => answer(g)} autoFocus={g === 3} data-testid={`grade-${g}`}>
                      {GRADE_LABEL[g]}
                      {intervals && <small>{intervals[g]}</small>}
                    </button>
                  ))}
                </div>
                <div className="faint">Phím tắt: 1 Quên · 2 Khó · 3 Nhớ · 4 Dễ. Từ “Quên” sẽ quay lại cuối lượt này.</div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
