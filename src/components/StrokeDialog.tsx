// Stroke order and handwriting practice for the characters of a word, with Hanzi Writer
// (https://github.com/chanind/hanzi-writer, MIT). Stroke data comes from hanzi-writer-data (Make Me a
// Hanzi, Arphic Public License) and is fetched from jsDelivr only when this dialog opens, so it needs
// an internet connection; nothing is bundled.
import { currentTheme } from '../lib/theme';
import { useEffect, useRef, useState } from 'react';

type Writer = {
  animateCharacter(o?: { onComplete?: () => void }): Promise<unknown>;
  quiz(o?: { onComplete?: (s: { totalMistakes: number }) => void }): Promise<unknown>;
  cancelQuiz(): void;
  showCharacter(): Promise<unknown>;
  hideCharacter(): Promise<unknown>;
};

interface Props {
  term: string;
  onClose: () => void;
}

export function StrokeDialog({ term, onClose }: Props) {
  const chars = [...term].filter((c) => /\p{Script=Han}/u.test(c));
  const [idx, setIdx] = useState(0);
  const [mode, setMode] = useState<'watch' | 'quiz'>('watch');
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [result, setResult] = useState<string | null>(null);
  const [run, setRun] = useState(0); // bumping it restarts the animation or the quiz
  const host = useRef<HTMLDivElement>(null);
  const writer = useRef<Writer | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => box.current?.focus(), []);

  const char = chars[idx];
  useEffect(() => {
    if (!char || !host.current) return;
    let alive = true;
    const el = host.current;
    el.innerHTML = '';
    setStatus('loading');
    setResult(null);
    const dark = currentTheme() === 'dark';
    import('hanzi-writer')
      .then(({ default: HanziWriter }) => {
        if (!alive) return;
        writer.current = HanziWriter.create(el, char, {
          width: 220,
          height: 220,
          padding: 10,
          showOutline: true,
          showCharacter: false,
          strokeAnimationSpeed: 1,
          delayBetweenStrokes: 250,
          strokeColor: dark ? '#e9e4d8' : '#2b2925',
          radicalColor: dark ? '#8cc3b1' : '#3f6f62',
          outlineColor: dark ? '#3a3832' : '#e2d9c7',
          drawingColor: dark ? '#e9e4d8' : '#2b2925',
          onLoadCharDataSuccess: () => alive && setStatus('ready'),
          onLoadCharDataError: () => alive && setStatus('error'),
        }) as unknown as Writer;
        if (mode === 'watch') writer.current.animateCharacter();
        else
          writer.current.quiz({
            onComplete: (s) => alive && setResult(s.totalMistakes === 0 ? 'Chính xác, không sai nét nào!' : `Xong! Sai ${s.totalMistakes} nét.`),
          });
      })
      .catch(() => alive && setStatus('error'));
    return () => {
      alive = false;
      writer.current?.cancelQuiz?.();
      writer.current = null;
    };
  }, [char, mode, run]);

  return (
    <div className="overlay" onClick={onClose}>
      <div
        className="review stroke-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={`Cách viết ${term}`}
        tabIndex={-1}
        ref={box}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === 'Escape' && onClose()}
        data-testid="stroke-dialog"
      >
        {chars.length > 1 && (
          <div className="row" role="tablist" aria-label="Chọn chữ">
            {chars.map((c, i) => (
              <button key={i} className="btn small" role="tab" aria-selected={i === idx} onClick={() => setIdx(i)} lang="zh-CN">
                {c}
              </button>
            ))}
          </div>
        )}
        <div className="stroke-box" ref={host} aria-hidden="true" />
        {status === 'loading' && <div className="faint">Đang tải nét chữ…</div>}
        {status === 'error' && <div className="notice error">Không tải được dữ liệu nét chữ của “{char}”. Tính năng này cần kết nối mạng (dữ liệu từ jsDelivr).</div>}
        {mode === 'quiz' && status === 'ready' && <div className="faint">{result ?? 'Viết chữ vào ô bằng chuột hoặc ngón tay, theo đúng thứ tự nét. Sai 3 lần sẽ có gợi ý.'}</div>}
        <div className="row">
          <button
            className="btn"
            onClick={() => {
              setMode('watch');
              setRun((r) => r + 1);
            }}
          >
            Xem cách viết
          </button>
          <button
            className="btn primary"
            onClick={() => {
              setMode('quiz');
              setRun((r) => r + 1);
            }}
          >
            Tập viết
          </button>
          <button className="btn ghost" onClick={onClose}>
            Đóng
          </button>
        </div>
        <div className="faint" style={{ fontSize: 12 }}>
          Nét chữ: Hanzi Writer · dữ liệu Make Me a Hanzi (Arphic Public License)
        </div>
      </div>
    </div>
  );
}
