import { useEffect, useState } from 'react';
import { Bookshelf } from './components/Bookshelf';
import { GlossaryPage } from './components/GlossaryPage';
import { Notebook } from './components/Notebook';
import { Reader } from './components/Reader';
import { SentencesPage } from './components/SentencesPage';
import { installSample } from './lib/library';
import { applyTheme, initialTheme, type Theme } from './lib/theme';
import { dueCount } from './lib/vocab';
import { AppProvider, useApp } from './state';

type View = { name: 'shelf' } | { name: 'reader'; bookId: string; chapter?: number; nonce: number } | { name: 'notebook' } | { name: 'sentences' } | { name: 'glossary'; bookId: string };

function Shell() {
  const { status, vocab } = useApp();
  const due = dueCount(vocab);
  const [view, setView] = useState<View | null>(null);
  const [startupError, setStartupError] = useState<string | null>(null);
  const [theme, setTheme] = useState<Theme>(initialTheme);
  useEffect(() => applyTheme(theme, false), [theme]);
  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    applyTheme(next, true);
    setTheme(next);
  };

  useEffect(() => {
    installSample()
      .then(() => setView({ name: 'shelf' }))
      .catch(() => {
        setStartupError('Trình duyệt không cho phép lưu dữ liệu (IndexedDB). Hãy tắt chế độ ẩn danh hoặc cho phép lưu trữ cho trang này.');
        setView({ name: 'shelf' });
      });
  }, []);

  const open = (bookId: string, chapter?: number) => setView({ name: 'reader', bookId, chapter, nonce: Date.now() });

  return (
    <>
      <header className="topbar">
        <button className="brand" onClick={() => setView({ name: 'shelf' })}>
          <span className="seal" aria-hidden="true">
            仙
          </span>
          <span className="brand-name">Tiên Văn</span>
        </button>
        <span className="faint" title={status.model ?? ''}>
          <span className={`status-dot${status.configured ? ' on' : ''}`} aria-hidden="true" />
          <span className="status-text">{status.configured ? (status.provider === 'ollama' ? `AI trên máy · ${status.model}` : 'Claude đã kết nối') : 'Chế độ miễn phí (từ điển)'}</span>
        </span>
        <nav className="nav" aria-label="Chính">
          <button aria-current={view?.name === 'shelf' || view?.name === 'reader' ? 'page' : undefined} onClick={() => setView({ name: 'shelf' })}>
            Giá sách
          </button>
          <button aria-current={view?.name === 'notebook' ? 'page' : undefined} onClick={() => setView({ name: 'notebook' })}>
            Sổ từ
            {due > 0 && (
              <span className="due-badge" title={`${due} từ đến hạn ôn`} data-testid="due-badge">
                {due}
              </span>
            )}
          </button>
          <button aria-current={view?.name === 'sentences' ? 'page' : undefined} onClick={() => setView({ name: 'sentences' })}>
            Nhập môn
          </button>
        </nav>
        <button
          className="theme-toggle"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Chuyển sang chế độ ban ngày' : 'Chuyển sang chế độ ban đêm'}
          title={theme === 'dark' ? 'Chế độ ban ngày' : 'Chế độ ban đêm'}
          data-testid="theme-toggle"
        >
          <span aria-hidden="true">{theme === 'dark' ? '☀️' : '🌙'}</span>
        </button>
      </header>
      {startupError && (
        <div className="page">
          <div className="notice error">{startupError}</div>
        </div>
      )}
      <main>
        {view?.name === 'shelf' && <Bookshelf onOpen={open} onGlossary={(bookId) => setView({ name: 'glossary', bookId })} />}
        {view?.name === 'reader' && (
          <Reader
            key={`${view.bookId}:${view.nonce}`}
            bookId={view.bookId}
            initialChapter={view.chapter}
            onBack={() => setView({ name: 'shelf' })}
            onGlossary={(bookId) => setView({ name: 'glossary', bookId })}
          />
        )}
        {view?.name === 'notebook' && <Notebook />}
        {view?.name === 'sentences' && <SentencesPage />}
        {view?.name === 'glossary' && <GlossaryPage bookId={view.bookId} onRead={() => open(view.bookId)} />}
      </main>
    </>
  );
}

export default function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}
