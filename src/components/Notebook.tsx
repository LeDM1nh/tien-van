import { useMemo, useState } from 'react';
import { deleteVocab, matchesQuery, toCsv } from '../lib/vocab';
import { SOURCE_LABEL } from '../lib/gloss';
import { useApp } from '../state';

function download(name: string, content: string) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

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
  const { vocab, refreshVocab, toast } = useApp();
  const [q, setQ] = useState('');
  const [confirm, setConfirm] = useState<string | null>(null);
  const filtered = useMemo(() => vocab.filter((v) => matchesQuery(v, q)), [vocab, q]);

  return (
    <div className="page">
      <h1>Sổ từ</h1>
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
                  {v.review?.remembered && <span className="src">đã nhớ</span>}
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
    </div>
  );
}
