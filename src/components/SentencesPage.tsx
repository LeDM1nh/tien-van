// "Nhập môn": a beginner's path in four steps: Bắt đầu (tones, sounds, characters), Từ thông dụng
// (everyday words in lessons), Từ ghép câu (the words that hold sentences together) and Cấu trúc câu (patterns compared with Vietnamese, examples with pinyin,
// a word-order exercise).
import { pinyin } from 'pinyin-pro';
import { useMemo, useState } from 'react';
import { BUILDERS } from '../data/builders';
import { EVERYDAY } from '../data/everyday';
import { SENTENCE_LEVELS, type SentenceExample, type SentencePattern } from '../data/sentences';
import { playRecording } from '../lib/humanAudio';
import { speakSentence } from '../lib/sentenceAudio';
import { useApp } from '../state';
import { BeginnerGuide } from './BeginnerGuide';
import { WordGroups } from './WordGroups';

const chunksOf = (zh: string) => zh.split('/');
const plain = (zh: string) => zh.replace(/\//g, '');
const chunkPinyin = (chunk: string) => pinyin(chunk.replace(/[^\p{Script=Han}]/gu, ''));

/** Shuffle the chunks so that the order is never the answer itself (when there are 2+ distinct chunks). */
export function shuffleChunks(chunks: string[], random = Math.random): number[] {
  const idx = chunks.map((_, i) => i);
  if (new Set(chunks).size < 2) return idx;
  const answer = chunks.join('');
  for (let tries = 0; tries < 20; tries++) {
    for (let i = idx.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [idx[i], idx[j]] = [idx[j], idx[i]];
    }
    if (idx.map((i) => chunks[i]).join('') !== answer) return idx;
  }
  return [...idx.slice(1), idx[0]];
}

type Tab = 'start' | 'words' | 'builders' | 'patterns';
const TABS: [Tab, string][] = [
  ['start', '1. Bắt đầu'],
  ['words', '2. Từ thông dụng'],
  ['builders', '3. Từ ghép câu'],
  ['patterns', '4. Cấu trúc câu'],
];

export function SentencesPage() {
  const [tab, setTab] = useState<Tab>('start');
  const go = (t: Tab) => {
    setTab(t);
    window.scrollTo(0, 0);
  };
  return (
    <div className="page sentences" data-testid="sentences">
      <h1>Nhập môn tiếng Trung</h1>
      <div className="tabs" role="tablist">
        {TABS.map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={`btn${tab === id ? ' primary' : ''}`} onClick={() => go(id)}>
            {label}
          </button>
        ))}
      </div>
      {tab === 'start' && <BeginnerGuide onGo={go} />}
      {tab === 'patterns' && (
        <>
          <p className="faint">
            Cách ghép câu tiếng Trung, từ câu đơn giản nhất đến câu ghép, kèm chỗ khác với tiếng Việt. Mỗi cấu trúc có bài “Ghép câu”: bấm các mảnh theo
            đúng thứ tự.
          </p>
          {SENTENCE_LEVELS.map((lv) => (
            <section key={lv.id} className="pt-level" data-testid={`pt-${lv.id}`}>
              <h2>{lv.titleVi}</h2>
              {lv.patterns.map((p) => (
                <PatternCard key={p.id} p={p} />
              ))}
            </section>
          ))}
          <p className="faint">Chưa có bản ghi giọng người thật nào đọc cả câu mà được phép dùng lại, nên câu ví dụ được đọc bằng Kokoro v1.1-zh: một giọng AI được huấn luyện riêng cho tiếng Trung phổ thông (Apache 2.0), đã kiểm tra bằng máy nhận dạng giọng nói. Từ đơn lẻ vẫn là giọng người thật.</p>
        </>
      )}
      {tab === 'builders' && (
        <WordGroups
          groups={BUILDERS}
          intro="Những từ nhỏ dùng để ghép câu: 是, 的, 了, 在, 把… Mỗi từ có vai trò trong câu và một câu ví dụ (bấm vào câu để nghe)."
          searchLabel="Tìm từ ghép câu"
          placeholder="Tìm: chữ Hán, pinyin hoặc nghĩa (vd. 的, ba, bị)"
        />
      )}
      {tab === 'words' && (
        <WordGroups
          groups={EVERYDAY}
          intro="Từ và câu thông dụng nhất, chia thành 18 bài theo thứ tự nên học: bắt đầu từ chào hỏi, số đếm, gia đình."
          searchLabel="Tìm từ thông dụng"
          placeholder="Tìm: chữ Hán, pinyin hoặc nghĩa (vd. 谢谢, xiexie, cảm ơn)"
        />
      )}
    </div>
  );
}

function PatternCard({ p }: { p: SentencePattern }) {
  const { toast } = useApp();
  const [open, setOpen] = useState(false);
  async function say(text: string) {
    const r = await speakSentence(text);
    if (!r.ok) toast(r.messageVi);
  }
  return (
    <article className="pt-card" data-testid="pattern">
      <button className="pt-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="pt-title">{p.titleVi}</span>
        <span className="pt-formula" lang="zh-CN">
          {p.formula}
        </span>
      </button>
      {open && (
        <div className="pt-body">
          <p>{p.explainVi}</p>
          {p.contrastVi && (
            <p className="pt-contrast">
              <strong>So với tiếng Việt:</strong> {p.contrastVi}
            </p>
          )}
          {p.audio && (
            <button
              className="btn small"
              onClick={async () => {
                if (!(await playRecording(p.audio!))) toast('Không phát được bản ghi. Kiểm tra kết nối mạng.');
              }}
            >
              🔊 Nghe cấu trúc (giọng người thật)
            </button>
          )}
          <ul className="pt-examples">
            {p.examples.map((e) => (
              <li key={e.zh}>
                <ExampleLine e={e} />
                <button className="btn small ghost" onClick={() => say(plain(e.zh))} aria-label={`Nghe ${plain(e.zh)}`}>
                  🔊
                </button>
              </li>
            ))}
          </ul>
          <Exercise examples={p.examples} />
        </div>
      )}
    </article>
  );
}

function ExampleLine({ e }: { e: SentenceExample }) {
  return (
    <div className="pt-example">
      <div className="pt-chunks" lang="zh-CN">
        {chunksOf(e.zh).map((c, i) => (
          <span key={i} className="pt-chunk">
            <span className="pt-py">{chunkPinyin(c) || '\u00a0'}</span>
            <span className="pt-zh">{c}</span>
          </span>
        ))}
      </div>
      <div className="faint">{e.vi}</div>
    </div>
  );
}

function Exercise({ examples }: { examples: SentenceExample[] }) {
  const [n, setN] = useState(0);
  const e = examples[n % examples.length];
  const chunks = useMemo(() => chunksOf(e.zh), [e]);
  const order = useMemo(() => shuffleChunks(chunks), [chunks]);
  const [picked, setPicked] = useState<number[]>([]);
  const done = picked.length === chunks.length;
  const correct = done && picked.map((i) => chunks[i]).join('') === chunks.join('');
  const next = () => {
    setPicked([]);
    setN(n + 1);
  };
  return (
    <div className="pt-exercise" data-testid="exercise">
      <div className="pt-ex-title">
        <strong>Ghép câu:</strong> {e.vi}
      </div>
      <div className="pt-answer" lang="zh-CN" data-testid="exercise-answer">
        {picked.map((i, k) => (
          <button key={k} className="pt-piece placed" onClick={() => setPicked(picked.filter((_, j) => j !== k))}>
            {chunks[i]}
          </button>
        ))}
        {!picked.length && <span className="faint">Bấm các mảnh bên dưới theo đúng thứ tự…</span>}
      </div>
      <div className="pt-pieces" lang="zh-CN">
        {order.map((i) =>
          picked.includes(i) ? null : (
            <button key={i} className="pt-piece" data-testid="piece" onClick={() => setPicked([...picked, i])}>
              {chunks[i]}
            </button>
          ),
        )}
      </div>
      {done && (
        <div className={`pt-result ${correct ? 'ok' : 'wrong'}`} data-testid="exercise-result">
          {correct ? 'Đúng rồi!' : `Chưa đúng. Đáp án: ${plain(e.zh)}`}
          <button className="btn small" onClick={correct ? next : () => setPicked([])}>
            {correct ? 'Câu khác' : 'Thử lại'}
          </button>
        </div>
      )}
    </div>
  );
}
