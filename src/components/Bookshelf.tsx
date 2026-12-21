import { useCallback, useEffect, useRef, useState } from 'react';
import { deleteBook, listBooks, type BookMeta } from '../lib/db';
import { ImportError, importFile, importPasted } from '../lib/importers';
import { addImportedBook, installSample } from '../lib/library';
import { SAMPLE_BOOK_ID } from '../sample/sample';
import { useApp } from '../state';

interface Props {
  onOpen: (bookId: string, chapter?: number) => void;
  onGlossary: (bookId: string) => void;
}

export function Bookshelf({ onOpen, onGlossary }: Props) {
  const { toast } = useApp();
  const [books, setBooks] = useState<BookMeta[] | null>(null);
  const [error, setError] = useState<{ message: string; recovery: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<'file' | 'paste'>('file');
  const [pasteText, setPasteText] = useState('');
  const [pasteTitle, setPasteTitle] = useState('');
  const [drag, setDrag] = useState(false);
  const [openToc, setOpenToc] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => setBooks(await listBooks()), []);
  useEffect(() => {
    refresh();
  }, [refresh]);

  const handleError = (e: unknown) => {
    if (e instanceof ImportError) setError({ message: e.messageVi, recovery: e.recoveryVi });
    else setError({ message: 'Không nhập được file này.', recovery: 'Thử lưu lại thành TXT (UTF-8) hoặc dán văn bản trực tiếp.' });
  };

  async function importFiles(files: FileList | File[]) {
    setError(null);
    setBusy(true);
    try {
      for (const f of Array.from(files)) {
        const book = await importFile(f);
        await addImportedBook(book);
        toast(`Đã thêm “${book.title}” (${book.chapters.length} chương)`);
      }
    } catch (e) {
      handleError(e);
    } finally {
      setBusy(false);
      if (fileInput.current) fileInput.current.value = '';
      refresh();
    }
  }

  async function importPaste() {
    setError(null);
    try {
      const book = importPasted(pasteText, pasteTitle);
      await addImportedBook(book);
      setPasteText('');
      setPasteTitle('');
      toast(`Đã thêm “${book.title}”`);
      refresh();
    } catch (e) {
      handleError(e);
    }
  }

  async function remove(id: string) {
    await deleteBook(id);
    setConfirmDelete(null);
    toast('Đã xóa truyện khỏi giá sách');
    refresh();
  }

  const hasSample = books?.some((b) => b.id === SAMPLE_BOOK_ID);

  return (
    <div className="page">
      <h1>Giá sách</h1>
      <section
        className={`import${drag ? ' drag' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          if (e.dataTransfer.files.length) importFiles(e.dataTransfer.files);
        }}
        aria-label="Thêm truyện"
      >
        <div className="tabs" role="tablist">
          <button className="btn small" role="tab" aria-selected={mode === 'file'} onClick={() => setMode('file')}>
            Tải file lên
          </button>
          <button className="btn small" role="tab" aria-selected={mode === 'paste'} onClick={() => setMode('paste')}>
            Dán văn bản
          </button>
        </div>
        {mode === 'file' ? (
          <div className="row">
            <input
              ref={fileInput}
              type="file"
              accept=".txt,.epub,.docx,text/plain,application/epub+zip,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              multiple
              onChange={(e) => e.target.files && importFiles(e.target.files)}
              aria-label="Chọn file truyện"
              data-testid="file-input"
            />
            <span className="faint">.txt (UTF-8, UTF-16, GB18030), .epub không DRM, .docx — hoặc kéo thả file vào đây.</span>
            {busy && <span className="loading">Đang đọc file…</span>}
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 8 }}>
            <input type="text" placeholder="Tên truyện (không bắt buộc)" value={pasteTitle} onChange={(e) => setPasteTitle(e.target.value)} />
            <textarea
              placeholder="Dán văn bản tiếng Trung vào đây. Dòng dạng 第一章 … sẽ được tách thành chương."
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              aria-label="Văn bản tiếng Trung"
            />
            <div>
              <button className="btn primary" onClick={importPaste} disabled={!pasteText.trim()}>
                Thêm vào giá sách
              </button>
            </div>
          </div>
        )}
        {error && (
          <div className="notice error" role="alert" style={{ marginTop: 12 }}>
            <strong>{error.message}</strong>
            <div>Cách khắc phục: {error.recovery}</div>
            <div className="row" style={{ marginTop: 8 }}>
              <button className="btn small" onClick={() => setMode('paste')}>
                Dán văn bản thay thế
              </button>
              <button className="btn small ghost" onClick={() => setError(null)}>
                Đóng
              </button>
            </div>
          </div>
        )}
      </section>

      {books === null ? (
        <p className="loading">Đang mở thư viện…</p>
      ) : books.length === 0 ? (
        <div className="notice">
          Giá sách đang trống. Tải lên một truyện, hoặc{' '}
          <button
            className="btn small"
            onClick={async () => {
              await installSample(true);
              refresh();
            }}
          >
            thêm lại truyện mẫu
          </button>
        </div>
      ) : (
        <div className="shelf">
          {books.map((b) => {
            const pos = b.progress;
            return (
              <article className="book" key={b.id} data-testid="book">
                <div className="book-head">
                  <h2 className="book-title">{b.title}</h2>
                  <span className="faint">
                    {b.chapterTitles.length} chương
                    {pos ? ` · đang đọc chương ${pos.chapter + 1}, đoạn ${pos.paragraph + 1}` : ' · chưa đọc'}
                  </span>
                </div>
                {pos && <div className="faint" style={{ fontFamily: 'var(--zh-font)' }}>{b.chapterTitles[pos.chapter]}</div>}
                <div className="book-actions">
                  <button className="btn primary" onClick={() => onOpen(b.id)}>
                    {pos ? 'Đọc tiếp' : 'Bắt đầu đọc'}
                  </button>
                  <button className="btn" onClick={() => setOpenToc(openToc === b.id ? null : b.id)} aria-expanded={openToc === b.id}>
                    Mục lục
                  </button>
                  <button className="btn" onClick={() => onGlossary(b.id)}>
                    Thuật ngữ
                  </button>
                  {confirmDelete === b.id ? (
                    <>
                      <button className="btn danger" onClick={() => remove(b.id)}>
                        Xóa hẳn
                      </button>
                      <button className="btn ghost" onClick={() => setConfirmDelete(null)}>
                        Hủy
                      </button>
                    </>
                  ) : (
                    <button className="btn ghost danger" onClick={() => setConfirmDelete(b.id)}>
                      Xóa
                    </button>
                  )}
                </div>
                {openToc === b.id && (
                  <ol className="chapter-list">
                    {b.chapterTitles.map((t, i) => (
                      <li key={i}>
                        <button onClick={() => onOpen(b.id, i)}>
                          {pos?.chapter === i ? '▸ ' : ''}
                          {t} <span className="faint">({b.chapterSizes[i]} đoạn)</span>
                        </button>
                      </li>
                    ))}
                  </ol>
                )}
              </article>
            );
          })}
          {!hasSample && (
            <button
              className="btn ghost"
              onClick={async () => {
                await installSample(true);
                refresh();
              }}
            >
              Thêm lại truyện mẫu
            </button>
          )}
        </div>
      )}
    </div>
  );
}
