// "Xây dựng": common characters and words used on building sites, with pinyin, Hán Việt, HSK level,
// meaning, audio, stroke order and one-click saving to the notebook.
import { useEffect, useMemo, useState } from 'react';
import { CONSTRUCTION, type ConstructionWord } from '../data/construction';
import { foldForSearch } from '../../shared/text';
import { hanVietSync, loadHanViet } from '../lib/hanviet';
import { getHsk, hskLabel, loadHsk } from '../lib/hsk';
import { speakMandarin } from '../lib/speech';
import { saveWord } from '../lib/vocab';
import { useApp } from '../state';
import { StrokeDialog } from './StrokeDialog';

const pinyinJoined = (py: string) => py.replace(/ /g, '');

export function ConstructionPage() {
  const { vocabByTerm, refreshVocab, toast } = useApp();
  const [q, setQ] = useState('');
  const [, setReady] = useState(0);
  const [strokes, setStrokes] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    Promise.allSettled([loadHanViet(), loadHsk()]).then(() => alive && setReady((n) => n + 1));
    return () => {
      alive = false;
    };
  }, []);

  const groups = useMemo(() => {
    const f = foldForSearch(q.trim());
    if (!f) return CONSTRUCTION;
    return CONSTRUCTION.map((g) => ({
      ...g,
      words: g.words.filter((x) => x.zh.includes(q.trim()) || foldForSearch(x.vi).includes(f) || foldForSearch(x.py.replace(/ /g, '')).includes(f.replace(/ /g, ''))),
    })).filter((g) => g.words.length);
  }, [q]);

  async function save(x: ConstructionWord) {
    await saveWord({ term: x.zh, pinyin: pinyinJoined(x.py), meaning: { vi: x.vi, source: 'offline', addedAt: Date.now() }, example: null });
    await refreshVocab();
    toast(`Đã lưu ${x.zh} vào Sổ từ`);
  }

  async function speak(text: string) {
    const r = await speakMandarin(text, false);
    if (!r.ok) toast(r.messageVi);
  }

  const hsk = getHsk();
  return (
    <div className="page construction" data-testid="construction">
      <h1>Từ vựng xây dựng</h1>
      <p className="faint">
        Chữ và từ thường gặp trên công trường, bản vẽ và biển báo. Bấm 🔊 để nghe, “Lưu” để đưa vào Sổ từ và ôn theo lịch, “Nét viết” để xem cách
        viết chữ.
      </p>
      <input className="search" type="search" placeholder="Tìm: chữ Hán, pinyin hoặc nghĩa (vd. 钢, gangjin, cốt thép)" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Tìm từ xây dựng" />
      {!groups.length && <p className="faint">Không có từ nào khớp.</p>}
      {groups.map((g) => (
        <section key={g.id} className="cx-group" data-testid={`cx-${g.id}`}>
          <h2>{g.titleVi}</h2>
          <p className="faint">{g.noteVi}</p>
          <div className={`cx-grid${g.id === 'chars' ? ' chars' : ''}`}>
            {g.words.map((x) => {
              const hv = hanVietSync(x.zh, x.py.split(' '));
              const level = hsk?.get(x.zh);
              const saved = vocabByTerm.has(x.zh);
              return (
                <article key={x.zh} className="cx-card" data-testid="cx-word">
                  <div className="cx-head">
                    <span className="cx-zh" lang="zh-CN">
                      {x.zh}
                    </span>
                    {level && <span className="hsk-badge">{hskLabel(level)}</span>}
                  </div>
                  <div className="cx-py">{x.py}</div>
                  {hv && <div className="faint cx-hv">Hán Việt: {hv}</div>}
                  <div className="cx-vi">{x.vi}</div>
                  {!!x.examples?.length && (
                    <div className="faint cx-ex" lang="zh-CN">
                      {x.examples.join(' · ')}
                    </div>
                  )}
                  <div className="cx-actions">
                    <button className="btn small ghost" onClick={() => speak(x.zh)} aria-label={`Nghe ${x.zh}`}>
                      🔊
                    </button>
                    <button className="btn small" onClick={() => setStrokes(x.zh)}>
                      Nét viết
                    </button>
                    <button className="btn small primary" disabled={saved} onClick={() => save(x)}>
                      {saved ? 'Đã lưu' : 'Lưu'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ))}
      {strokes && <StrokeDialog term={strokes} onClose={() => setStrokes(null)} />}
    </div>
  );
}
