import { useCallback, useEffect, useRef, useState } from "react";
import { deleteBook, listBooks, type BookMeta } from "../lib/db";
import { ImportError, importFile, importPasted } from "../lib/importers";
import { LIBRARY, classicBookId, installClassic } from "../lib/classics";
import { LEVEL_BANDS, difficultyLabel } from "../lib/difficulty";

const UNIT = { classic: "hồi", modern: "phần", news: "bài" } as const;
import { CVDICT_CREDIT } from "../lib/cvdict";
import { addImportedBook, installSample } from "../lib/library";
import { simplifyIfTraditional } from "../lib/importers/script";
import type { ImportedBook } from "../lib/importers";
import { SAMPLE_BOOK_ID } from "../sample/sample";
import { exportBackup, importBackup } from "../lib/backup";
import { getKnownWords } from "../lib/db";
import { useApp } from "../state";
import { download } from "../lib/download";

interface Props {
  onOpen: (bookId: string, chapter?: number) => void;
  onGlossary: (bookId: string) => void;
}

export function Bookshelf({ onOpen, onGlossary }: Props) {
  const { toast, refreshVocab, replaceKnown } = useApp();
  const restoreInput = useRef<HTMLInputElement>(null);
  const [books, setBooks] = useState<BookMeta[] | null>(null);
  const [error, setError] = useState<{
    message: string;
    recovery: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<"file" | "paste">("file");
  const [pasteText, setPasteText] = useState("");
  const [pasteTitle, setPasteTitle] = useState("");
  const [drag, setDrag] = useState(false);
  const [openToc, setOpenToc] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [classicBusy, setClassicBusy] = useState<string | null>(null);
  const [toSimplified, setToSimplified] = useState(
    () => localStorage.getItem("tv-t2s") !== "0",
  );

  /** Add a book, converting traditional characters to simplified first when that option is on. */
  async function addBook(
    raw: ImportedBook,
  ): Promise<{ book: ImportedBook; converted: boolean }> {
    const r = toSimplified
      ? await simplifyIfTraditional(raw)
      : { book: raw, converted: false };
    await addImportedBook(r.book);
    return r;
  }
  const fileInput = useRef<HTMLInputElement>(null);
  // On phones the import box starts folded so the library is visible without scrolling.
  const [importOpen, setImportOpen] = useState(
    () => !window.matchMedia?.("(max-width: 560px)").matches,
  );

  const refresh = useCallback(async () => setBooks(await listBooks()), []);
  useEffect(() => {
    refresh();
  }, [refresh]);

  const handleError = (e: unknown) => {
    if (e instanceof ImportError)
      setError({ message: e.messageVi, recovery: e.recoveryVi });
    else
      setError({
        message: "Không nhập được file này.",
        recovery: "Thử lưu lại thành TXT (UTF-8) hoặc dán văn bản trực tiếp.",
      });
  };

  async function importFiles(files: FileList | File[]) {
    setError(null);
    setBusy(true);
    try {
      for (const f of Array.from(files)) {
        const { book, converted } = await addBook(await importFile(f));
        toast(
          `Đã thêm “${book.title}” (${book.chapters.length} chương)${converted ? " · đã chuyển phồn thể sang giản thể" : ""}`,
        );
      }
    } catch (e) {
      handleError(e);
    } finally {
      setBusy(false);
      if (fileInput.current) fileInput.current.value = "";
      refresh();
    }
  }

  async function importPaste() {
    setError(null);
    try {
      const { book, converted } = await addBook(
        importPasted(pasteText, pasteTitle),
      );
      setPasteText("");
      setPasteTitle("");
      toast(
        `Đã thêm “${book.title}”${converted ? " · đã chuyển phồn thể sang giản thể" : ""}`,
      );
      refresh();
    } catch (e) {
      handleError(e);
    }
  }

  async function remove(id: string) {
    await deleteBook(id);
    setConfirmDelete(null);
    toast("Đã xóa truyện khỏi giá sách");
    refresh();
  }

  const hasSample = books?.some((b) => b.id === SAMPLE_BOOK_ID);

  async function openClassic(id: string) {
    const meta = LIBRARY.find((c) => c.id === id);
    if (!meta) return;
    setClassicBusy(id);
    try {
      await installClassic(meta);
      onOpen(classicBookId(id));
    } catch (e) {
      toast(e instanceof Error ? e.message : "Không tải được truyện.");
      setClassicBusy(null);
    }
  }

  return (
    <div className="page">
      <h1>Giá sách</h1>
      <section
        className={`import${drag ? " drag" : ""}`}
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
        {!importOpen ? (
          <button
            className="btn import-open"
            onClick={() => setImportOpen(true)}
            data-testid="import-open"
          >
            ＋ Thêm truyện của bạn (file hoặc dán văn bản)
          </button>
        ) : (
          <>
            <div className="tabs" role="tablist">
              <button
                className="btn small"
                role="tab"
                aria-selected={mode === "file"}
                onClick={() => setMode("file")}
              >
                Tải file lên
              </button>
              <button
                className="btn small"
                role="tab"
                aria-selected={mode === "paste"}
                onClick={() => setMode("paste")}
              >
                Dán văn bản
              </button>
            </div>
            <label className="check faint" style={{ margin: "6px 0" }}>
              <input
                type="checkbox"
                checked={toSimplified}
                data-testid="t2s"
                onChange={(e) => {
                  setToSimplified(e.target.checked);
                  localStorage.setItem("tv-t2s", e.target.checked ? "1" : "0");
                }}
              />
              Truyện chữ phồn thể (繁體) tự chuyển sang giản thể, để ngữ pháp,
              cấp HSK và tên riêng hoạt động đầy đủ
            </label>
            {mode === "file" ? (
              <div className="row">
                <button
                  className="btn"
                  onClick={() => fileInput.current?.click()}
                >
                  Chọn file…
                </button>
                <input
                  className="sr-only"
                  ref={fileInput}
                  type="file"
                  accept=".txt,.epub,.docx,text/plain,application/epub+zip,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  multiple
                  onChange={(e) =>
                    e.target.files && importFiles(e.target.files)
                  }
                  aria-label="Chọn file truyện"
                  data-testid="file-input"
                />
                <span className="faint">
                  .txt (UTF-8, UTF-16, GB18030), .epub không DRM, .docx — hoặc
                  kéo thả file vào đây.
                </span>
                {busy && <span className="loading">Đang đọc file…</span>}
              </div>
            ) : (
              <div style={{ display: "grid", gap: 8 }}>
                <input
                  type="text"
                  placeholder="Tên truyện (không bắt buộc)"
                  value={pasteTitle}
                  onChange={(e) => setPasteTitle(e.target.value)}
                />
                <textarea
                  placeholder="Dán văn bản tiếng Trung vào đây. Dòng dạng 第一章 … sẽ được tách thành chương."
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  aria-label="Văn bản tiếng Trung"
                />
                <div>
                  <button
                    className="btn primary"
                    onClick={importPaste}
                    disabled={!pasteText.trim()}
                  >
                    Thêm vào giá sách
                  </button>
                </div>
              </div>
            )}
            {error && (
              <div
                className="notice error"
                role="alert"
                style={{ marginTop: 12 }}
              >
                <strong>{error.message}</strong>
                <div>Cách khắc phục: {error.recovery}</div>
                <div className="row" style={{ marginTop: 8 }}>
                  <button
                    className="btn small"
                    onClick={() => setMode("paste")}
                  >
                    Dán văn bản thay thế
                  </button>
                  <button
                    className="btn small ghost"
                    onClick={() => setError(null)}
                  >
                    Đóng
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      {books === null ? (
        <p className="loading">Đang mở thư viện…</p>
      ) : books.length === 0 ? (
        <div className="notice">
          Giá sách đang trống. Tải lên một truyện, hoặc{" "}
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
                    {b.level && (
                      <span
                        className="hsk-badge"
                        title="Ước tính từ từ vựng HSK 3.0 của truyện"
                        style={{ marginLeft: 0, marginRight: 6 }}
                      >
                        {difficultyLabel(b.level)}
                      </span>
                    )}
                    {b.chapterTitles.length} chương
                    {pos
                      ? ` · đang đọc chương ${pos.chapter + 1}, đoạn ${pos.paragraph + 1}`
                      : " · chưa đọc"}
                  </span>
                </div>
                {pos && (
                  <div
                    className="faint"
                    style={{ fontFamily: "var(--zh-font)" }}
                  >
                    {b.chapterTitles[pos.chapter]}
                  </div>
                )}
                <div className="book-actions">
                  <button className="btn primary" onClick={() => onOpen(b.id)}>
                    {pos ? "Đọc tiếp" : "Bắt đầu đọc"}
                  </button>
                  <button
                    className="btn"
                    onClick={() => setOpenToc(openToc === b.id ? null : b.id)}
                    aria-expanded={openToc === b.id}
                  >
                    Mục lục
                  </button>
                  <button className="btn" onClick={() => onGlossary(b.id)}>
                    Thuật ngữ
                  </button>
                  {confirmDelete === b.id ? (
                    <>
                      <button
                        className="btn danger"
                        onClick={() => remove(b.id)}
                      >
                        Xóa hẳn
                      </button>
                      <button
                        className="btn ghost"
                        onClick={() => setConfirmDelete(null)}
                      >
                        Hủy
                      </button>
                    </>
                  ) : (
                    <button
                      className="btn ghost danger"
                      onClick={() => setConfirmDelete(b.id)}
                    >
                      Xóa
                    </button>
                  )}
                </div>
                {openToc === b.id && (
                  <ol className="chapter-list">
                    {b.chapterTitles.map((t, i) => (
                      <li key={i}>
                        <button onClick={() => onOpen(b.id, i)}>
                          {pos?.chapter === i ? "▸ " : ""}
                          {t}{" "}
                          <span className="faint">
                            ({b.chapterSizes[i]} đoạn)
                          </span>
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

      {books !== null && (
        <section
          className="classics"
          aria-label="Thư viện theo cấp độ"
          data-testid="library"
        >
          <h2 className="section-title">Thư viện theo cấp độ HSK</h2>
          <p className="faint">
            Cấp độ được tính từ chính văn bản: cấp thấp nhất mà từ vựng HSK 3.0
            phủ ít nhất 85% số từ. Truyện chỉ được tải về khi bạn mở lần đầu,
            sau đó đọc được offline.
          </p>
          {LEVEL_BANDS.map((band) => {
            const works = LIBRARY.filter((w) => band.levels.includes(w.level));
            if (!works.length) return null;
            return (
              <div
                className="level-band"
                key={band.id}
                data-testid={`band-${band.id}`}
              >
                <h3>{band.titleVi}</h3>
                <p className="faint">{band.noteVi}</p>
                <div className="shelf">
                  {works.map((c) => {
                    const installed = books.find(
                      (b) => b.id === classicBookId(c.id),
                    );
                    return (
                      <article
                        className="book classic"
                        key={c.id}
                        data-testid="classic"
                      >
                        <div className="book-head">
                          <h2 className="book-title">
                            <span lang="zh-CN">{c.titleZh}</span> · {c.titleVi}
                          </h2>
                          <span className="faint">
                            <span
                              className="hsk-badge"
                              style={{ marginLeft: 0, marginRight: 6 }}
                            >
                              {difficultyLabel(c.level)}
                            </span>
                            {c.authorVi}
                            {` (${c.authorZh})`}
                            {c.year ? ` · ${c.year}` : ""} · {c.chapterCount}{" "}
                            {"format" in c && c.format === "headlines"
                              ? "chủ đề"
                              : UNIT[c.kind ?? "classic"]}
                          </span>
                        </div>
                        <div className="faint">{c.blurbVi}</div>
                        <div className="book-actions">
                          {installed ? (
                            <button
                              className="btn"
                              onClick={() => onOpen(installed.id)}
                            >
                              {installed.progress ? "Đọc tiếp" : "Bắt đầu đọc"}
                            </button>
                          ) : (
                            <button
                              className="btn primary"
                              disabled={!!classicBusy}
                              onClick={() => openClassic(c.id)}
                            >
                              {classicBusy === c.id ? "Đang tải…" : "Mở truyện"}
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            );
          })}
          <p className="faint">
            Toàn bộ là văn bản thật, không viết lại hay giản lược. Tin tức lấy
            từ Wikinews tiếng Trung (giấy phép CC BY, ghi nguồn cuối mỗi bài);
            truyện và tiểu thuyết thuộc phạm vi công cộng (public domain), lấy
            từ Project Gutenberg. Tất cả đã chuyển sang chữ giản thể; ảnh, chú
            thích của người biên tập đời sau và danh sách nguồn đã được bỏ. Văn
            bản thật dưới HSK 4 rất hiếm: hãy tải truyện của bạn lên, Tiên Văn
            sẽ ước tính cấp độ.
          </p>
        </section>
      )}

      <section className="backup" data-testid="backup">
        <h2>Sao lưu dữ liệu</h2>
        <p className="faint">
          Truyện, sổ từ, lịch ôn và thuật ngữ chỉ lưu trong trình duyệt này.
          Trình duyệt có thể xóa chúng (chế độ ẩn danh, xóa dữ liệu trang, đổi
          máy). Hãy tải tệp sao lưu định kỳ; khôi phục sẽ gộp vào dữ liệu hiện
          có.
        </p>
        <div className="row">
          <button
            className="btn"
            data-testid="backup-export"
            onClick={async () => {
              const data = await exportBackup();
              download(
                `tien-van-sao-luu-${data.exportedAt.slice(0, 10)}.json`,
                JSON.stringify(data),
                "application/json",
              );
              toast("Đã tải tệp sao lưu");
            }}
          >
            Tải tệp sao lưu
          </button>
          <button className="btn" onClick={() => restoreInput.current?.click()}>
            Khôi phục từ tệp…
          </button>
          <input
            ref={restoreInput}
            type="file"
            accept=".json,application/json"
            hidden
            data-testid="backup-import"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              try {
                const r = await importBackup(await f.text());
                await refreshVocab();
                await replaceKnown(await getKnownWords());
                await refresh();
                toast(
                  `Đã khôi phục ${r.books} truyện, ${r.vocab} từ, ${r.glossary} thuật ngữ`,
                );
              } catch (err) {
                toast(
                  `${err instanceof Error ? err.message : "Không khôi phục được."} Hãy chọn tệp .json đã tải bằng “Tải tệp sao lưu”.`,
                );
              }
            }}
          />
        </div>
      </section>

      <footer className="credits faint">
        Nguồn dữ liệu: từ điển {CVDICT_CREDIT} (
        <a
          href="https://github.com/ph0ngp/CVDICT"
          target="_blank"
          rel="noreferrer"
        >
          github.com/ph0ngp/CVDICT
        </a>
        ) · truyện kinh điển từ bản điện tử công cộng của Project Gutenberg ·
        tin tức từ Wikinews tiếng Trung (CC BY) · âm Hán Việt từ
        hanviet-pinyin-words · pinyin từ pinyin-pro · cấp HSK từ Complete HSK
        Vocabulary · giọng đọc người thật từ audio-cmn (Yue Tan, Chen Wang, CC
        BY-SA 4.0) · lịch ôn FSRS từ ts-fsrs. Chi tiết trong
        THIRD_PARTY_NOTICES.md.
      </footer>
    </div>
  );
}
