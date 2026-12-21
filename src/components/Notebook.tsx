import { useMemo, useState } from 'react';
import { download } from '../lib/download';
import { hskText, hskWordsUpTo } from '../lib/hsk';
import { intervalLabel, isMature } from '../lib/srs';
import { dailyQueue, deleteVocab, dueCount, matchesQuery, toAnkiTsv, toCsv, toReviewItems, type ReviewItem } from '../lib/vocab';
import { ReviewDialog } from './ReviewDialog';
import { SOURCE_LABEL } from '../lib/gloss';
import { useApp } from '../state';


function markTerm(sentence: string, term: string) {
  const first = term.split('…')[0];
  const i = first ? sentence.indexOf(first) : -1;
  if (i < 0) return sentence;
  return (
    <>
      {sentence.slice(0, i)}
      <mark>{first}</mark>
      {sentence.slice(i + first.length)}
    </>
  );
}

export function Notebook() {
  const { vocab, refreshVocab, toast, known, setKnown, replaceKnown } = useApp();
  const [q, setQ] = useState('');
  const [review, setReview] = useState<ReviewItem[] | null>(null);
  const [hskBusy, setHskBusy] = useState(false);
  const [confirmClearKnown, setConfirmClearKnown] = useState(false);
  const now = Date.now();
  const due = useMemo(() => dueCount(vocab, now), [vocab, now]);
  const fresh = useMemo(() => vocab.filter((v) => !v.srs).length, [vocab]);
  const queueSize = useMemo(() => dailyQueue(vocab, now).length, [vocab, now]);
  const today = (iso = new Date().toISOString()) => iso.slice(0, 10);

  async function markHsk(max: number) {
    setHskBusy(true);
    try {
      const text = await hskText();
      if (!text) {
        toast('Không tải được danh sách HSK. Kiểm tra kết nối rồi thử lại.');
        return;
      }
      const words = hskWordsUpTo(text, max);
      await setKnown(words, true);
      toast(`Đã đánh dấu ${words.length} từ HSK 1–${max} là đã biết`);
    } finally {
      setHskBusy(false);
    }
  }
  const [confirm, setConfirm] = useState<string | null>(null);
  const filtered = useMemo(() => vocab.filter((v) => matchesQuery(v, q)), [vocab, q]);

  return (
    <div className="page">
      <h1>Sổ từ</h1>
      <section className="review-today" data-testid="review-today">
        <div>
          <strong>Ôn tập hôm nay</strong>
          <div className="faint">
            {due} từ đến hạn · {fresh} từ chưa ôn lần nào. Lịch ôn theo thuật toán FSRS (như Anki): nhớ càng chắc, lần ôn sau càng xa.
          </div>
        </div>
        <button className="btn primary" disabled={!queueSize} onClick={() => setReview(toReviewItems(dailyQueue(vocab)))} data-testid="start-daily-review">
          Bắt đầu ôn ({queueSize})
        </button>
      </section>
      <div className="row" style={{ marginBottom: 14 }}>
        <input
          className="search"
          style={{ flex: 1, minWidth: 220 }}
          type="search"
          placeholder="Tìm bằng chữ Hán, pinyin (có/không dấu) hoặc tiếng Việt (có/không dấu)"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Tìm trong sổ từ"
        />
        <button
          className="btn"
          disabled={!vocab.length}
          onClick={() => {
            download(`tien-van-so-tu-${new Date().toISOString().slice(0, 10)}.csv`, toCsv(filtered.length ? filtered : vocab));
            toast('Đã xuất CSV (UTF-8)');
          }}
        >
          Xuất CSV
        </button>
        <button
          className="btn"
          disabled={!vocab.length}
          title="Tệp nhập được vào Anki (File → Import): chữ Hán, pinyin, nghĩa, câu ví dụ, câu có chỗ trống"
          onClick={() => {
            download(`tien-van-anki-${today()}.txt`, toAnkiTsv(filtered.length ? filtered : vocab), 'text/plain;charset=utf-8');
            toast('Đã xuất tệp cho Anki');
          }}
          data-testid="export-anki"
        >
          Xuất Anki
        </button>
      </div>
      {vocab.length === 0 ? (
        <div className="notice">Chưa có từ nào. Khi đọc, bấm “Lưu từ” trong thẻ nghĩa hoặc “Lưu” trong bảng phân tích câu.</div>
      ) : filtered.length === 0 ? (
        <div className="notice">Không có từ nào khớp “{q}”.</div>
      ) : (
        <div className="vocab-list">
          <div className="faint">{filtered.length} từ</div>
          {filtered.map((v) => (
            <article className="vocab" key={v.id} data-testid="vocab-entry">
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <div className="row">
                  <span className="zh" lang="zh-CN">
                    {v.term}
                  </span>
                  <span style={{ color: 'var(--jade)' }}>{v.pinyin}</span>
                  {known.has(v.term) || isMature(v.srs) ? (
                    <span className="src">đã biết</span>
                  ) : v.srs ? (
                    <span className="src" title="Lần ôn tiếp theo">
                      {v.srs.due <= now ? 'đến hạn ôn' : `ôn sau ${intervalLabel(v.srs.due - now)}`}
                    </span>
                  ) : (
                    <span className="src">chưa ôn</span>
                  )}
                </div>
                {confirm === v.id ? (
                  <span className="row">
                    <button
                      className="btn small danger"
                      onClick={async () => {
                        await deleteVocab(v.id);
                        setConfirm(null);
                        await refreshVocab();
                        toast(`Đã xóa “${v.term}”`);
                      }}
                    >
                      Xóa hẳn
                    </button>
                    <button className="btn small ghost" onClick={() => setConfirm(null)}>
                      Hủy
                    </button>
                  </span>
                ) : (
                  <button className="btn small ghost danger" onClick={() => setConfirm(v.id)} aria-label={`Xóa ${v.term}`}>
                    Xóa
                  </button>
                )}
              </div>
              <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                {v.meanings.map((m, i) => (
                  <li key={i}>
                    <span className={`src${m.source === 'claude' ? ' claude' : ''}`}>{SOURCE_LABEL[m.source === 'user' ? 'vocab' : m.source]}</span>
                    {m.vi}
                  </li>
                ))}
              </ul>
              {v.examples.map((ex, i) => (
                <div className="example" key={i}>
                  <span lang="zh-CN">{markTerm(ex.sentence, v.term)}</span>
                  <div className="faint">
                    {ex.bookTitle} · {ex.chapterTitle} · lưu ngày {new Date(ex.addedAt).toLocaleDateString('vi-VN')}
                  </div>
                </div>
              ))}
            </article>
          ))}
        </div>
      )}

      <section className="known-words" data-testid="known-words">
        <h2>Từ đã biết ({known.size})</h2>
        <p className="faint">
          Từ đã biết không bị tô màu khi đọc, có thể ẩn pinyin, và được tính vào phần trăm hiểu của mỗi chương. Bấm “Đã biết” trong thẻ nghĩa để
          thêm từng từ, hoặc đánh dấu nhanh cả một cấp HSK bạn đã học (đề cương HSK 3.0).
        </p>
        <div className="row">
          {[1, 2, 3, 4, 5, 6].map((lv) => (
            <button key={lv} className="btn small" disabled={hskBusy} onClick={() => markHsk(lv)} data-testid={`known-hsk-${lv}`}>
              Tôi đã biết HSK 1–{lv}
            </button>
          ))}
          {confirmClearKnown ? (
            <>
              <button
                className="btn small danger"
                onClick={async () => {
                  await replaceKnown([]);
                  setConfirmClearKnown(false);
                  toast('Đã xóa danh sách từ đã biết');
                }}
              >
                Xóa hẳn
              </button>
              <button className="btn small ghost" onClick={() => setConfirmClearKnown(false)}>
                Hủy
              </button>
            </>
          ) : (
            <button className="btn small ghost danger" disabled={!known.size} onClick={() => setConfirmClearKnown(true)}>
              Xóa danh sách
            </button>
          )}
        </div>
      </section>

      {review && <ReviewDialog items={review} title="Ôn tập hôm nay" onClose={() => setReview(null)} onDone={refreshVocab} />}
    </div>
  );
}
