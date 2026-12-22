# Changelog

All notable changes to Tiên Văn. Each entry says why it helps learners. The gap analysis behind these
changes is in [docs/competitor-review.md](docs/competitor-review.md).

## Unreleased (branch `claude/improvements`)

### Added

- **Spaced repetition for the whole notebook (FSRS).** Sổ từ now has “Ôn tập hôm nay”: words that are
  due, then up to 10 new words. Each answer is Quên / Khó / Nhớ / Dễ, and each button shows when the
  word will come back (for example “3 ngày”). Scheduling uses FSRS through `ts-fsrs` (MIT), the same
  algorithm Anki uses by default. The chapter review uses the same schedule. The “Sổ từ” tab shows how
  many words are due. Keyboard: 1–4 to answer, Space to reveal.
  *Why:* before, a saved word was reviewed only if the learner remembered to open a chapter review, and
  “Đã nhớ” never brought it back. Timed reviews are what keeps vocabulary in long-term memory
  (Pleco, LingQ, Du Chinese and Anki all do this).
- **Known words and word status (new / learning / known).** “Đã biết” in the word card marks a word as
  known; saved words count as learning until their review interval reaches 21 days, then as known.
  In Sổ từ, “Tôi đã biết HSK 1–N” marks a whole HSK level as known in one click.
  *Why:* learners can see what they actually know, as in LingQ and Readibu, and every number below
  depends on it.
- **Pinyin only for unknown words, or no pinyin.** New “Hiển thị” menu in the reader: pinyin for every
  word, only for words not yet known, or hidden (it still appears when you point at or pin a word).
  *Why:* always-on pinyin lets the eye skip the characters; Du Chinese and Readibu offer the same
  choice so learners can wean themselves off it.
- **Colour for new and learning words.** Optional: new words get a blue underline, learning words a
  yellow background (LingQ's convention).
  *Why:* shows at a glance which words in a paragraph are worth attention.
- **Tone colours.** Optional colouring of pinyin by tone (1 red, 2 orange, 3 green, 4 blue, neutral grey;
  the MDBG/Zhongwen colours), with lighter colours in dark mode.
  *Why:* tones are hard for Vietnamese speakers too (tones 2/3 and 1/4 are often confused); colour makes
  them visible while reading.
- **HSK 3.0 levels.** The word card shows a badge such as “HSK 3” or “HSK 7–9”. Data: Complete HSK
  Vocabulary (MIT), reduced to word + level by `scripts/build-hsk.ts` (46 kB, loaded on first use).
  *Why:* learners study by HSK level; the badge tells them whether a word is core vocabulary to learn now
  or rare vocabulary they can skip.
- **Chapter difficulty.** Under each chapter title: “Bạn đã biết N% số từ của chương · M từ mới”, with a
  bar, new words by HSK level, and the most frequent new words in the chapter (a pre-reading list).
  Names and glossary terms are not counted.
  *Why:* research on extensive reading suggests ~95–98% known words for comfortable reading; learners
  can now choose chapters at the right level and pre-learn the words that matter most.
- **Pre-reading word list.** Opening the chapter statistics lists the 12 most frequent new words with
  pinyin, a short Vietnamese meaning, how often they occur and their HSK level, each with **Lưu** (saves
  it with its first sentence in the chapter as example) and **Đã biết**.
  *Why:* learning the handful of words that repeat most in a chapter before reading it makes the
  chapter much easier, like the vocabulary list Du Chinese shows before each lesson.
- **Character breakdown in word cards.** Every multi-character word now shows each character's Hán Việt
  reading and core meaning in one line (长老 = 长 Trưởng + 老 Lão). Before, this only appeared for words
  the dictionary didn't know.
  *Why:* for Vietnamese speakers Hán Việt is the strongest memory hook; seeing 修 tu + 炼 luyện makes 修炼
  “tu luyện” obvious and helps guess new words made of known characters (like Pleco's Characters tab).
- **Stroke order and writing practice.** “Nét viết” in a pinned word card opens an animation of each
  character's strokes (radical highlighted) and a **Tập viết** mode where you trace the character with
  mouse or finger and get hints after mistakes. Uses Hanzi Writer (MIT); stroke data (Make Me a Hanzi,
  Arphic Public License) is fetched from jsDelivr only when the dialog opens, so this one feature needs
  internet and adds nothing to the download. Minh chose this option on 2026-12-21.
  *Why:* knowing stroke order helps remember and recognise characters and is a staple of Pleco and
  Skritter; Tiên Văn had nothing for writing.
- **“I know the rest of this page”.** Below each page: “Tôi biết hết các từ mới còn lại trên trang (N)”.
  It asks for confirmation, marks only words that are still new (saved words stay “learning”), and
  offers **Hoàn tác** right after.
  *Why:* LingQ's most-used habit: after reading a page, every word you did not need to look up becomes
  known, so the known-word count and the chapter percentages stay accurate without clicking word by word.
- **Anki export.** “Xuất Anki” in Sổ từ writes a tab-separated file that Anki imports directly
  (File → Import): Hanzi, Pinyin, Meaning, the example sentence with the word in bold, the same
  sentence with the word blanked, and tags per book.
  *Why:* many learners already review on their phone in Anki; Zhongwen and Pleco offer the same export.
- **Backup and restore.** “Sao lưu dữ liệu” on the bookshelf downloads one JSON file with books, reading
  positions, the notebook, review schedules, glossaries and known words; restoring merges it back
  (known words are merged, never dropped).
  *Why:* everything lives only in the browser, which can clear it (private mode, “clear site data”, a
  new phone). This is the only way to move to another device without losing months of work.
- **Traditional characters are converted on import.** Books in traditional characters (繁體) are
  converted to simplified with opencc-js when they are added, unless the learner unticks the option.
  *Why:* the grammar notes, HSK levels, name detection and glossaries all work on simplified text, and
  many web novels are published in traditional characters.

- **Library grouped by HSK level, with more real works.** The bookshelf's library is now
  “Thư viện theo cấp độ HSK”, in shelves from easiest to hardest: Mới bắt đầu (HSK 1–2), Sơ cấp (HSK 3–4),
  Trung cấp (HSK 5–6), Cao cấp (HSK 7–9) and Văn cổ (beyond HSK). Empty shelves are hidden. Each work
  shows its level, computed from its own text: the lowest HSK level whose words cover at least 85% of the
  running words (`src/lib/difficulty.ts`). Four real, public-domain works were added, all from Project
  Gutenberg via the GITenberg mirrors:
  - 郁达夫 Yu Dafu, 沉沦 (1921) — HSK 6, the easiest real work found;
  - 鲁迅 Lu Xun, 呐喊 (1923, incl. 故乡, 孔乙己, 阿Q正传) and 朝花夕拾 (1928) — HSK 7–9;
  - 刘鹗 Liu E, 老残游记 (1907) — HSK 7–9, much easier than the four classics.
  The notes a later editor appended to the Lu Xun stories were removed, since they are not the author's
  text. Uploaded books also get an estimated level badge. Requested by Minh on 2026-12-21, who asked for
  real works only: an earlier version of this change had three AI-written beginner stories, which were
  removed.
  *Why:* the four Ming–Qing classics are beyond HSK 9 (their HSK 1–9 words cover only 67–80% of the
  text); ordering by level lets a learner start with the easiest real book and step up. No real
  public-domain literature was found below HSK 6, so the beginner shelves stay empty; learners can upload
  their own texts, which get a level too.

- **Real news at HSK 4–6, from Chinese Wikinews.** Three new shelves of real news reports from
  维基新闻 (zh.wikinews.org), written by Wikinews contributors under Creative Commons Attribution (CC BY):
  - 新闻标题 · Tiêu đề tin tức — 55 dated headlines (2006–2024) grouped by topic, **HSK 4**;
  - 短新闻 · Tin ngắn dễ đọc — 27 short reports (2006–2024): holidays, weather forecasts, world population,
    video games, Japanese trains…, **HSK 5**;
  - 新闻 · Tin tức — 32 reports (2008–2025), the three newest HSK 6 reports in each of 12 topics.
  Chosen by measuring the level of about 3,000 articles from the science, technology, health, culture,
  economy, environment, weather, transport, education, sport, society and world categories: only about
  1.5% of full reports are HSK 5 or easier, while many headlines are HSK 3–4, so the easiest shelf is
  headlines. Reports about suicide or killings were left out. `scripts/build-news.ts` pins every article
  to a revision, removes images, infoboxes, references and the source list, keeps the wording unchanged,
  converts to simplified characters, and ends each report with a credit line (Wikinews, revision link,
  licence, changes). Requested by Minh on 2026-12-21 (“use news or headlines instead of children's books,
  we want the usage to be close to reality as possible”); an intermediate version with translated
  children's picture books was dropped before it was committed.
  *Why:* learners at HSK 3–5 had nothing real to read in the library; news is the everyday written
  Chinese they will meet (numbers, dates, institutions, 据…报道, 表示, 预计), and headlines teach the
  compressed headline style that textbooks skip.

- **Real speakers instead of the synthetic voice (🔊).** The word card in the reader and the
  Nhập môn pages now play recordings of native Mandarin speakers from audio-cmn
  (github.com/hugolpz/audio-cmn, CC BY-SA 4.0): 8,596 words and characters read by Yue Tan and 1,679
  syllables in every tone read by Chen Wang. A single character is played from the syllable recording that
  matches its reading in context (行 háng / xíng). A word without its own recording is read syllable by
  syllable by the same speaker, with the spoken tone changes (你好 → ní hǎo, 不客气 → bú kè…). Only a
  35 kB index is bundled (`scripts/build-audio-index.ts`); each clip is streamed from the pinned commit
  through jsDelivr, or from GitHub if jsDelivr fails. The browser's voice is used only offline or for
  text that cannot be read this way, and whole example sentences still use it, because no openly licensed
  recordings of arbitrary sentences exist. Requested by Minh on 2026-12-22.

- **Example sentences read by a Mandarin-specialized voice model instead of the browser's voice.**
  All 96 example sentences in “Từ ghép câu” and “Cấu trúc câu” now play a clip made in advance with
  Kokoro v1.1-zh (hexgrad/Kokoro-82M-v1.1-zh, Apache 2.0), a speech model trained specifically for
  Mandarin, run offline with sherpa-onnx (`scripts/build-sentence-audio.py`). The clips are bundled with
  the app (1.3 MB, `public/data/audio/sentences/`), so every learner hears the same voice, also offline.
  Real-speaker recordings were looked for first: Tatoeba has about 5,800 recorded Mandarin sentences, but
  5,741 of them carry no licence (Tatoeba: such audio “may not be reused outside the Tatoeba project”) and
  the other 84 are non-commercial only, so none could be used. To choose the voice, every sentence was
  generated with MeloTTS-Chinese and seven Kokoro voices and transcribed back with a Chinese speech
  recogniser (Paraformer-zh); Kokoro v1.1-zh voice 75 was understood best (1.6% character errors; most
  remaining “errors” are sound-alikes such as 得/的, 她/他). The page says plainly that sentences use an AI
  voice and single words a real speaker. Requested by Minh on 2026-12-22 (“replace all ai voice parts or
  atleast use an AI thats specialized for the task”).
  *Why:* the browser voice depends on the device (often robotic, sometimes Taiwanese or missing), so
  learners heard unreliable tones in exactly the sentences meant to model correct speech.
- **Day/night button.** A 🌙/☀️ button in the top bar switches between day and night mode. The choice is
  remembered on the device; the first visit starts in the device's mode, after that the device setting is
  ignored. Requested by Minh on 2026-12-22 (“have a button where users can pick between night and day mode
  instead of automatic”).
  *Why:* many learners read at night on a phone set to light mode (or the reverse), and could not change it.
- **Phone layout pass (before sharing with testers).** Checked every main screen at iPhone size as a
  first-time user and fixed what got in the way:
  - Reader: back button and chapter on one line, every tool on one line below it that scrolls sideways
    (it used to wrap onto four uneven rows and push the text halfway down the screen).
  - Reader: the help note at the top can be hidden with ×, and stays hidden.
  - Word card: the close button is now 44×44 px (Apple's minimum tap size) instead of 30×30.
  - Bookshelf: on phones the upload box is folded into one “＋ Thêm truyện của bạn” button, so the HSK
    library shows on the first screen; the browser's English “Choose Files / No file chosen” control is
    replaced by a Vietnamese “Chọn file…” button.
  - Nhập môn: the four tabs stay on one row that scrolls sideways instead of wrapping into tall boxes.
  - Grey help text is darker (contrast 4.5:1, the WCAG AA minimum; it was 2.7:1).
  *Why:* testers will mostly open the link on a phone; the first screen should show what to read.
- **Better device voice in the reader.** Book sentences cannot be prepared in advance, so the reader still
  uses the device's voice, but it now picks the most natural Mainland Mandarin voice available (Edge/Windows
  “Natural” voices, Apple Enhanced/Premium, Google's online voice) instead of the first one listed.
  *Why:* the same device often has both an old robotic voice and a neural one; learners got the robotic one.
  *Why:* synthetic voices often get tones and neutral tones wrong, and learners imitate what they hear.
- **Học câu: how to build sentences, and the everyday words to build them with.** New “Học câu” tab:
  - *Cấu trúc câu*: 23 patterns in four steps, from basic sentences (是, 很 + adjective, 不/没, 吗,
    question words, measure words) through word order that differs from Vietnamese (time and place before
    the verb, modifiers with 的 before the noun, 比, 得) and aspect (了, 在/正在, 过, 想/要/会/能) to common
    complex sentences (因为…所以, 虽然…但是, 如果…就, 一…就, 把, 被, 越来越, 除了…以外). Each pattern has
    a formula, an explanation, a “So với tiếng Việt” note on the usual mistake, 2–3 examples with pinyin
    above each chunk and audio, and a “Ghép câu” exercise: tap the shuffled chunks in the right order.
    Patterns that audio-cmn recorded (一…就…, 越来越, 除了…以外) can be heard in a real voice.
  - *Từ cơ bản*: everyday words for speaking and writing (expanded into the beginner lessons below).
  Written for Tiên Văn (`src/data/sentences.ts`, `src/data/everyday.ts`); tests check the pinyin, that
  every exercise is solvable and never starts solved, and that referenced recordings exist. On narrow
  screens the menu buttons are smaller so all four fit. Requested by Minh on 2026-12-22.
  *Why:* the reader teaches recognition; these pages teach production, the step to speaking and writing,
  and they focus on where Vietnamese word order misleads (明天在公司开会, not 开会在公司明天).

- **Nhập môn: a beginner's path for learners who know no Chinese yet.** The “Học câu” tab became
  “Nhập môn tiếng Trung” with three steps:
  1. *Bắt đầu*: how Chinese differs from Vietnamese (characters, pinyin, tones, no verb conjugation, the
     Hán Việt advantage); the four tones played by a real speaker with Vietnamese comparisons and a
     listening quiz; the sounds Vietnamese speakers get wrong (zh/ch/sh/r, z/c/s, j/q/x, aspirated
     p/t/k, ü, e) with recordings; how characters are built from parts (好 = 女 + 子, 休 = 亻 + 木) with
     stroke order; and the order in which to use the app.
  2. *Từ thông dụng*: 263 everyday words and phrases in 18 lessons in learning order: greetings, numbers,
     people, family, question words, time and dates, food, shopping, places and transport, home, body and
     health, feelings, weather and colours, verbs, adjectives, measure words, connectors, particles.
  3. *Từ ghép câu*: 40 sentence-building words (是 有 在, 不 没 很 也 都, 的 了 过 着 得 地, 吗 呢 吧,
     和 跟 给 从 到 对 比 把 被, 想 要 会 能 可以, 因为 所以 但是 如果 还是 然后), each with its role in
     the sentence and an example sentence with pinyin (tap to hear).
  4. *Cấu trúc câu*: the 23 sentence patterns.
  Every word card shows pinyin, Hán Việt, HSK level and meaning, plays a real speaker, shows stroke
  order and saves to Sổ từ. Requested by Minh on 2026-12-22 (“common phrases overall… like a guide for
  beginners. they might not even know simple words”; “construction words… are used a lot to construct
  sentences”). An earlier commit on this branch had misread that as building-site vocabulary (a
  “Xây dựng” tab); it was removed at Minh's choice.
  *Why:* the app assumed learners could already read; a beginner needs tones, sounds and the first few
  hundred words before any text makes sense.
- Hán Việt readings: characters whose ü is spelled “u:” in the Hán Việt data (女 nữ) now get a reading
  too; set phrases no longer show a character-by-character Hán Việt line.

### Changed

- The chapter review now has four answers (Quên / Khó / Nhớ / Dễ) instead of “Ôn lại / Đã nhớ”, and
  updates the same FSRS schedule. Forgotten words come back once more at the end of the session.
- A one-line placeholder keeps the chapter text from jumping while the chapter statistics are computed.

- On phones the “Hiển thị” menu spans the toolbar instead of running off-screen, and the toolbar buttons
  wrap instead of being cut off.
- Before any word is marked known, the chapter line says so and points to the new-word list, instead of
  showing a discouraging “0%”.

### Tests

- New unit tests (`tests/learning-progress.test.ts`): HSK data and build script, FSRS scheduling and
  daily queue, word status and chapter statistics, tone detection, Anki export, backup round trip,
  traditional → simplified conversion.
- New browser checks in `e2e/run.mjs`: HSK badge, marking a word known, pinyin only for unknown words,
  tone colours, chapter statistics, daily review with interval preview, Anki export, backup and restore.

### Third-party

- `ts-fsrs` 5.4 (MIT) added as a dependency. Version 5 is used because version 6 needs Node 24, and
  this project supports Node 20.12+.
- `public/data/hsk/hsk30.txt.gz` from Complete HSK Vocabulary (MIT), credited in
  THIRD_PARTY_NOTICES.md and in the bookshelf footer.

### Fixed

- **Hán Việt readings cut short when a syllable has two readings.** The Hán Việt data marks alternative
  readings of one syllable with “|” (施工 → “thi | thí công”), but the app treated “|” as separating
  whole-word readings and kept only “thi”. Now every syllable keeps its first reading (施工 thi công,
  监理 giám lý, 尺寸 thước thốn). This affected the word card in the reader too. A test checks that every
  word in the Nhập môn lists gets one Hán Việt syllable per character.
  *Why:* a half reading is misleading; Hán Việt is how Vietnamese learners connect a new word to one they
  already know.
