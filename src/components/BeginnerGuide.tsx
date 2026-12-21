// "Bắt đầu": a first lesson for learners who know no Chinese at all: how Chinese differs from
// Vietnamese, the four tones (with a listening quiz), the sounds Vietnamese speakers find hard, how
// characters are built, and the order in which to use the rest of the app. Sounds are real recordings.
import { useState } from 'react';
import { playSyllables } from '../lib/humanAudio';
import { useApp } from '../state';
import { StrokeDialog } from './StrokeDialog';

const TONES = [
  { key: 'ma1', py: 'mā', name: 'Thanh 1', vi: 'Cao và bằng, kéo dài. Như đọc “ma” ở giọng cao nhất của bạn.' },
  { key: 'ma2', py: 'má', name: 'Thanh 2', vi: 'Đi lên, gần thanh sắc: “má”.' },
  { key: 'ma3', py: 'mǎ', name: 'Thanh 3', vi: 'Xuống thấp rồi lên, gần thanh hỏi “mả” nhưng trầm hơn. Trong câu thường chỉ xuống thấp.' },
  { key: 'ma4', py: 'mà', name: 'Thanh 4', vi: 'Rơi mạnh từ cao xuống, dứt khoát như ra lệnh. Không kéo dài như thanh huyền.' },
];

const SOUNDS: { title: string; vi: string; items: [string, string][] }[] = [
  { title: 'zh · ch · sh · r', vi: 'Cong đầu lưỡi lên. zh gần “tr”, ch là “tr” bật hơi, sh gần “s” uốn lưỡi, r gần “r” nhẹ.', items: [['zhi1', 'zhī'], ['chi1', 'chī'], ['shi1', 'shī'], ['ri4', 'rì']] },
  { title: 'z · c · s', vi: 'Đầu lưỡi thẳng, chạm sau răng. z gần “ch” không bật hơi, c như “ts” bật hơi mạnh, s là “x”.', items: [['zi4', 'zì'], ['ci2', 'cí'], ['si1', 'sī']] },
  { title: 'j · q · x', vi: 'Mặt lưỡi chạm vòm, môi dẹt. j gần “ch” mềm, q là j bật hơi, x gần “x” mềm.', items: [['ji1', 'jī'], ['qi1', 'qī'], ['xi1', 'xī']] },
  { title: 'b/p · d/t · g/k', vi: 'Khác nhau ở hơi: p, t, k bật mạnh hơi ra; b, d, g không bật hơi (không giống b, đ tiếng Việt).', items: [['ba1', 'bā'], ['pa1', 'pā'], ['da4', 'dà'], ['ta1', 'tā'], ['ge1', 'gē'], ['ke1', 'kē']] },
  { title: 'ü', vi: 'Đọc “i” nhưng chúm tròn môi, gần “uy”. Sau j, q, x, y viết là u: ju = jü.', items: [['nv3', 'nǚ'], ['lv4', 'lǜ'], ['yu2', 'yú']] },
  { title: 'e · er', vi: 'e gần “ơ” (hơi lùi sau); er là “ơ” cong lưỡi.', items: [['e4', 'è'], ['he1', 'hē'], ['er4', 'èr']] },
];

const PARTS: { zh: string; vi: string; parts: string }[] = [
  { zh: '好', vi: 'tốt', parts: '女 (người phụ nữ) + 子 (đứa con)' },
  { zh: '明', vi: 'sáng', parts: '日 (mặt trời) + 月 (mặt trăng)' },
  { zh: '休', vi: 'nghỉ', parts: '亻 (người) + 木 (cây): người tựa gốc cây' },
  { zh: '林', vi: 'rừng', parts: '木 + 木: hai cây' },
  { zh: '河', vi: 'sông', parts: '氵 (nước) + 可 (gợi âm hé)' },
  { zh: '想', vi: 'nghĩ, nhớ', parts: '相 (gợi âm xiāng) + 心 (tim, lòng)' },
  { zh: '打', vi: 'đánh', parts: '扌 (tay) + 丁' },
  { zh: '吃', vi: 'ăn', parts: '口 (miệng) + 乞 (gợi âm)' },
];

const QUIZ = ['ma', 'ba', 'di', 'tang', 'hao', 'mai', 'shi', 'yi', 'wu', 'fang'];

/** Every syllable recording the guide can play (checked against the audio index in tests). */
export const GUIDE_SYLLABLES = [...TONES.map((t) => t.key), ...SOUNDS.flatMap((g) => g.items.map(([k]) => k)), ...QUIZ.flatMap((q) => [1, 2, 3, 4].map((t) => `${q}${t}`))];

export function BeginnerGuide({ onGo }: { onGo: (tab: 'words' | 'builders' | 'patterns') => void }) {
  const { toast } = useApp();
  const [strokes, setStrokes] = useState<string | null>(null);
  const play = async (keys: string[]) => {
    if (!(await playSyllables(keys))) toast('Không phát được bản ghi. Kiểm tra kết nối mạng.');
  };
  return (
    <div className="guide" data-testid="guide">
      <section>
        <h2>1. Tiếng Trung khác tiếng Việt ở đâu?</h2>
        <ul>
          <li>
            <strong>Chữ Hán</strong> (汉字) không ghi âm: mỗi chữ là một âm tiết và mang nghĩa. Người mới học đọc bằng <strong>pinyin</strong> (chữ
            Latin ghi cách đọc) đặt trên chữ, như trong trình đọc của Tiên Văn.
          </li>
          <li>
            <strong>Bốn thanh</strong> và một thanh nhẹ. Đổi thanh là đổi nghĩa: mā 妈 (mẹ), mǎ 马 (ngựa).
          </li>
          <li>
            <strong>Không chia động từ</strong>: 我去, 我昨天去, 我明天去 đều là 去. Thời gian do từ chỉ thời gian và 了, 过 cho biết.
          </li>
          <li>
            <strong>Lợi thế của người Việt</strong>: rất nhiều từ tiếng Việt có gốc Hán. 学生 = học sinh, 问题 = vấn đề, 注意 = chú ý. Hãy xem dòng
            “Hán Việt” trên mỗi thẻ từ.
          </li>
        </ul>
      </section>

      <section>
        <h2>2. Bốn thanh điệu</h2>
        <p className="faint">Bấm để nghe giọng người thật, rồi đọc theo.</p>
        <div className="tone-grid">
          {TONES.map((t) => (
            <button key={t.key} className="tone-card" onClick={() => play([t.key])} data-testid="tone">
              <span className="tone-py">{t.py}</span>
              <strong>{t.name}</strong>
              <span className="faint">{t.vi}</span>
            </button>
          ))}
        </div>
        <p className="faint">
          Thanh nhẹ (không dấu) đọc ngắn và nhẹ, như “ma” trong 妈妈 māma. Hai thanh 3 đứng liền nhau thì thanh đầu đọc thành thanh 2: 你好 nǐ hǎo →
          ní hǎo.
        </p>
        <ToneQuiz play={play} />
      </section>

      <section>
        <h2>3. Những âm người Việt hay đọc sai</h2>
        {SOUNDS.map((g) => (
          <div key={g.title} className="sound-row">
            <div>
              <strong className="sound-title">{g.title}</strong>
              <div className="faint">{g.vi}</div>
            </div>
            <div className="sound-buttons">
              {g.items.map(([k, py]) => (
                <button key={k} className="btn small" onClick={() => play([k])}>
                  🔊 {py}
                </button>
              ))}
            </div>
          </div>
        ))}
      </section>

      <section>
        <h2>4. Chữ Hán được ghép từ các bộ phận</h2>
        <p className="faint">
          Nhiều chữ gồm một bộ chỉ nghĩa (氵 nước, 扌 tay, 口 miệng, 亻 người, 木 cây, 心 lòng) và một phần gợi cách đọc. Nhận ra bộ thủ giúp đoán nghĩa
          và nhớ chữ lâu hơn. Bấm vào chữ để xem cách viết từng nét.
        </p>
        <div className="parts-grid">
          {PARTS.map((p) => (
            <button key={p.zh} className="part-card" onClick={() => setStrokes(p.zh)}>
              <span className="cx-zh" lang="zh-CN">
                {p.zh}
              </span>
              <span>{p.vi}</span>
              <span className="faint" lang="zh-CN">
                {p.parts}
              </span>
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2>5. Học theo thứ tự nào?</h2>
        <ol className="path">
          <li>
            <button className="linkish" onClick={() => onGo('words')}>
              Từ thông dụng
            </button>
            : học từ Bài 1 (chào hỏi) đến Bài 18, mỗi ngày một bài. Bấm “Lưu” để đưa từ vào Sổ từ.
          </li>
          <li>
            <strong>Sổ từ</strong> → “Ôn tập hôm nay”: ôn vài phút mỗi ngày, ứng dụng tự nhắc đúng lúc sắp quên.
          </li>
          <li>
            <button className="linkish" onClick={() => onGo('builders')}>
              Từ ghép câu
            </button>
            : những từ nhỏ giữ câu lại với nhau (是, 的, 了, 在, 把…), mỗi từ có câu ví dụ.
          </li>
          <li>
            <button className="linkish" onClick={() => onGo('patterns')}>
              Cấu trúc câu
            </button>
            : ghép các từ đã học thành câu, làm bài “Ghép câu”.
          </li>
          <li>
            <strong>Giá sách</strong>: khi đã biết khoảng 600 từ, thử đọc kệ “Tiêu đề tin tức” (HSK 4). Di chuột vào từ lạ để xem nghĩa.
          </li>
        </ol>
      </section>
      {strokes && <StrokeDialog term={strokes} onClose={() => setStrokes(null)} />}
    </div>
  );
}

function ToneQuiz({ play }: { play: (keys: string[]) => Promise<void> }) {
  const [q, setQ] = useState(() => pick());
  const [answer, setAnswer] = useState<number | null>(null);
  const [score, setScore] = useState({ right: 0, total: 0 });
  function pick() {
    return { syl: QUIZ[Math.floor(Math.random() * QUIZ.length)], tone: 1 + Math.floor(Math.random() * 4) };
  }
  const choose = (t: number) => {
    if (answer !== null) return;
    setAnswer(t);
    setScore((s) => ({ right: s.right + (t === q.tone ? 1 : 0), total: s.total + 1 }));
  };
  const next = () => {
    const n = pick();
    setQ(n);
    setAnswer(null);
    play([`${n.syl}${n.tone}`]);
  };
  return (
    <div className="tone-quiz" data-testid="tone-quiz">
      <strong>Luyện nghe thanh điệu:</strong> bấm “Nghe”, rồi chọn thanh bạn nghe được.
      <div className="row">
        <button className="btn small" onClick={() => play([`${q.syl}${q.tone}`])}>
          🔊 Nghe
        </button>
        {[1, 2, 3, 4].map((t) => (
          <button key={t} className={`btn small${answer === t ? (t === q.tone ? ' primary' : ' danger') : ''}`} onClick={() => choose(t)} data-testid={`tone-answer-${t}`}>
            Thanh {t}
          </button>
        ))}
        <span className="faint">
          {score.right}/{score.total} đúng
        </span>
      </div>
      {answer !== null && (
        <div className={`pt-result ${answer === q.tone ? 'ok' : 'wrong'}`} data-testid="tone-result">
          {answer === q.tone ? 'Đúng rồi!' : `Chưa đúng: đó là thanh ${q.tone}.`} ({q.syl}
          {q.tone})
          <button className="btn small" onClick={next}>
            Câu khác
          </button>
        </div>
      )}
    </div>
  );
}
