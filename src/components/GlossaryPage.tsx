import { useEffect, useState } from 'react';
import { deleteGlossary, getBook, listGlossary, putGlossary, type BookMeta, type GlossaryEntry } from '../lib/db';
import { KIND_LABEL } from '../lib/gloss';
import { useApp } from '../state';

const EMPTY = { term: '', vi: '', kind: 'name' as GlossaryEntry['kind'], note: '' };

export function GlossaryPage({ bookId, onRead }: { bookId: string; onRead: () => void }) {
  const { toast } = useApp();
  const [book, setBook] = useState<BookMeta | null>(null);
  const [items, setItems] = useState<GlossaryEntry[]>([]);
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState<string | null>(null);

  const refresh = async () => setItems(await listGlossary(bookId));
  useEffect(() => {
    getBook(bookId).then((b) => setBook(b ?? null));
    refresh();
  }, [bookId]); // eslint-disable-line react-hooks/exhaustive-deps

  async function save() {
    const term = form.term.trim();
    const vi = form.vi.trim();
    if (!term || !vi) return;
    if (editing && editing !== term) await deleteGlossary(bookId, editing);
    await putGlossary({ bookId, term, vi, kind: form.kind, note: form.note.trim(), updatedAt: Date.now() });
    setForm(EMPTY);
    setEditing(null);
    await refresh();
    toast(`Đã lưu ${term} = ${vi}`);
  }

  return (
    <div className="page">
      <h1>Thuật ngữ · {book?.title ?? ''}</h1>
      <p className="muted">
        Tên người, tông môn, địa danh và cảnh giới của riêng truyện này. Cách gọi tiếng Việt bạn chọn được dùng khi tách từ, trong thẻ nghĩa và
        được gửi kèm (chỉ những mục có trong câu đang xem) để Claude dùng thống nhất. Ghi chú nên dựa trên phần bạn đã đọc để tránh tiết lộ
        nội dung.
      </p>
      <div className="book" style={{ marginBottom: 16 }}>
        <div className="grid2">
          <label className="field">
            Chữ Hán
            <input value={form.term} onChange={(e) => setForm({ ...form, term: e.target.value })} placeholder="例: 青云宗" lang="zh-CN" />
          </label>
          <label className="field">
            Cách gọi tiếng Việt
            <input value={form.vi} onChange={(e) => setForm({ ...form, vi: e.target.value })} placeholder="ví dụ: Thanh Vân Tông" />
          </label>
          <label className="field">
            Loại
            <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as GlossaryEntry['kind'] })}>
              {Object.entries(KIND_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Ghi chú (không bắt buộc)
            <input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="dựa trên phần đã đọc" />
          </label>
        </div>
        <div className="row" style={{ marginTop: 10 }}>
          <button className="btn primary" onClick={save} disabled={!form.term.trim() || !form.vi.trim()}>
            {editing ? 'Cập nhật' : 'Thêm thuật ngữ'}
          </button>
          {editing && (
            <button
              className="btn ghost"
              onClick={() => {
                setEditing(null);
                setForm(EMPTY);
              }}
            >
              Hủy sửa
            </button>
          )}
          <button className="btn ghost" onClick={onRead} style={{ marginLeft: 'auto' }}>
            Về trang đọc
          </button>
        </div>
      </div>
      {items.length === 0 ? (
        <div className="notice">Chưa có thuật ngữ nào. Bạn cũng có thể thêm từ thẻ nghĩa khi đọc (nút “+ Thuật ngữ”).</div>
      ) : (
        <table className="gloss">
          <thead>
            <tr>
              <th>Chữ Hán</th>
              <th>Tiếng Việt</th>
              <th>Loại</th>
              <th>Ghi chú</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {items.map((g) => (
              <tr key={g.term}>
                <td className="zh" lang="zh-CN">
                  {g.term}
                </td>
                <td>{g.vi}</td>
                <td>{KIND_LABEL[g.kind]}</td>
                <td className="faint">{g.note}</td>
                <td>
                  <span className="row">
                    <button
                      className="btn small"
                      onClick={() => {
                        setEditing(g.term);
                        setForm({ term: g.term, vi: g.vi, kind: g.kind, note: g.note });
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                    >
                      Sửa
                    </button>
                    <button
                      className="btn small ghost danger"
                      onClick={async () => {
                        await deleteGlossary(bookId, g.term);
                        refresh();
                      }}
                    >
                      Xóa
                    </button>
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
