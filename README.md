# Tiên Văn

A local-first web app for Vietnamese speakers learning Mandarin by reading Chinese xianxia (仙侠) stories.
Upload a story, read it with tone-marked pinyin under every word, hover for Vietnamese help, break a
sentence down, and turn the words you meet into a notebook and short chapter reviews.

*Ứng dụng đọc truyện tiên hiệp tiếng Trung cho người Việt mới học: pinyin dưới từng từ, rê chuột để xem
nghĩa tiếng Việt, bôi đen câu để phân tích ngữ pháp, lưu từ và ôn tập theo chương.*

## Quick start (no API key needed)

Requires Node.js 20.12 or newer.

```bash
cd tien-van
npm install
npm run build
npm start
```

Open http://127.0.0.1:8787. The built-in sample chapter (第一章 山洞修炼) works fully offline, with
hand-written Vietnamese explanations, pinyin, sentence analyses and examples.

## The free path (no account, no API key)

Everything below runs inside the browser, so it also works when the built app is put on free static
hosting (see "Publishing as a website or phone app").

- **CVDICT dictionary** (~122,000 Chinese → Vietnamese words and phrases, CC BY-SA 4.0). Loaded once
  (about 4 MB) and cached. Hover cards show its meanings, readings that match the text come first,
  and a "Cụm từ có chứa từ này" list shows longer phrases around the word (修炼成仙 around 修炼).
- **Phrase recognition:** after the browser's word segmenter, a dictionary pass keeps known phrases,
  idioms and names of 3+ characters together, joins ordinary two-character words that were split
  (只 + 见 → 只见), and splits unknown merges by longest match. Glossary terms always win.
- **Names and unknown words:** character names, sects and places are detected in each chapter
  (a common surname plus one or two characters, a sect or place suffix such as 宗/门/山/城, a name that
  repeats, or a name before a title such as 张长老) and shown in Hán Việt (林风 → Lâm Phong,
  青云宗 → Thanh Vân Tông), labelled "Tên riêng (tự nhận biết)". A word no dictionary knows shows the
  Hán Việt and meaning of each character, links to thivien and Google Dịch, and "+ Thuật ngữ" saves
  your own meaning for the whole book. No word is ever left without a meaning.
- **Dịch sát từng từ:** the sentence panel shows a literal Vietnamese gloss for each word in Chinese
  order, the whole sentence glued together, and its Hán Việt reading.
- **Ngữ pháp trong câu:** rule-based notes for common patterns: 把/将, 被, 还没…就, 一…就, 越…越,
  了/过/着, 是…的, 的 (word order), 在 + place + 里/上, 得/地 complements, directional and potential
  complements, 比, (快)要…了, paired connectives (虽然…但是, 因为…所以, 如果…就, 连…都 …), questions
  (吗, V不V) and classical particles (曰, 之, 乃, 其, 者, 矣, 乎…). Hovering a note highlights the words.
- **Nghĩa dưới chữ:** a reader toggle that prints a short Vietnamese meaning under every word.
- **Dịch cả câu:** a reader toggle that shows the whole paragraph in Vietnamese. In Chrome it uses the
  browser's built-in on-device translator (free; Chrome downloads its Chinese→Vietnamese pack once).
  In other browsers it shows a rough translation built by the structure rules, labelled as such.
- **Cấu trúc câu:** the sentence panel splits each clause into chunks (chủ ngữ, động từ, tân ngữ,
  thời gian, nơi chốn, trạng ngữ, 把/被 phrases, bổ ngữ) with arrows to the verb each chunk belongs to,
  shows what modifies what inside 的/之 phrases, and picks role-based meanings (在 = ở / đang, 了 = đã /
  rồi, 着 = đang, 过 = đã từng). Word classes come from jieba's dictionary plus a hand-written table.
- **Nhập môn tiếng Trung:** a beginner's path: tones and hard sounds with real recordings and a tone
  quiz, how characters are built, 263 everyday words in 18 lessons, 40 sentence-building words with
  example sentences, and 23 sentence patterns compared with Vietnamese word order, with a word-order
  exercise.
- **Giọng người thật:** 🔊 plays native-speaker recordings from audio-cmn (CC BY-SA 4.0), streamed when
  needed. Example sentences are read by Kokoro v1.1-zh, an AI voice made for Mandarin (Apache 2.0),
  pre-generated and bundled; the reader picks the most natural Mandarin voice on the device.
- **Thư viện theo cấp độ HSK:** real texts only, on shelves from easiest to hardest, each labelled with the
  HSK level whose words cover 85% of its text. Real news from Chinese Wikinews (CC BY, credited under every
  report): news headlines (HSK 4), short reports (HSK 5) and reports (HSK 6). Public-domain works:
  郁达夫 沉沦 (HSK 6); 鲁迅 呐喊 and 朝花夕拾,
  刘鹗 老残游记 (HSK 7–9); 西游记 Tây Du Ký, 三国演义 Tam Quốc Diễn Nghĩa, 水浒传 Thủy Hử and 红楼梦 Hồng Lâu
  Mộng (beyond HSK). All from Project Gutenberg, converted to simplified characters; each downloads only
  when opened. `npx tsx scripts/build-library.ts <gutenberg-clones>` rebuilds the later works and checks
  every recorded level; `NODE_USE_ENV_PROXY=1 npx tsx scripts/build-news.ts <cache-dir>` rebuilds the news
  from the pinned Wikinews revisions.

Dictionary meanings are not contextual: they list what a word can mean, and the grammar notes help put
the pieces in Vietnamese order. For natural whole-sentence translations, add an AI below.

## Optional: free AI on your own computer (Ollama)

1. Install Ollama (https://ollama.com) and download a model that knows Chinese well, for example
   `ollama pull qwen3:8b` (about 5 GB; a 16 GB Mac handles it). Smaller models are faster but make more
   mistakes.
2. In `.env`: `AI_PROVIDER=ollama` and `OLLAMA_MODEL=qwen3:8b` (the exact name `ollama list` shows).
3. Restart the app. The header shows "AI trên máy · qwen3:8b". Hover lookups and **Phân tích câu**
   now use it; nothing leaves your computer. Local models are slower than Claude (`AI_TIMEOUT_MS`,
   default 110000).

The app talks only to `http://127.0.0.1:11434`. On a public website this option is not available.


For development with hot reload: `npm run dev`, then open http://127.0.0.1:5173.

## Optional: Claude (paid API, best quality)

1. Create an API key in the Anthropic Console (https://console.anthropic.com/settings/keys).
2. `cp .env.example .env` and set `ANTHROPIC_API_KEY=...` in `.env`.
3. Restart `npm start`. The header shows “Claude đã kết nối” when the server sees a key.

Optional settings in `.env`: `CLAUDE_MODEL` (default `claude-opus-5-5`), `CLAUDE_TIMEOUT_MS`
(default 45000), `CLAUDE_FALLBACKS=off` to turn off the server-side refusal fallback (an Anthropic
beta that is on by default), `PORT`, `HOST` (default `127.0.0.1`, localhost only).

Without a key, uploaded books still open with local word segmentation, pinyin, Hán Việt readings and a
small offline dictionary. The app says clearly where a contextual explanation needs the key.

## Using it

- **Bookshelf (Giá sách):** upload `.txt` (UTF-8, UTF-16 with BOM, GB18030), text-based `.epub`
  (chapters in spine order) or `.docx` (headings become chapters), or paste text. Lines such as
  `第十二章 …` split chapters. Each book shows its chapter list, where you stopped, and a delete action.
  Unreadable files get a Vietnamese explanation and a way to recover (for example, paste the text).
- **Reading:** pinyin sits under each word and wraps with it. Hover a word to highlight the whole unit
  and see a card; click or tap to pin the card and use **Lưu từ**, **Phân tích câu**, **Nghe** and
  **+ Thuật ngữ**. Keyboard: focus a word, ←/→ to move, Enter to pin, `a` to analyse, Escape to close.
  Long chapters are paged at paragraph boundaries; your chapter and paragraph are restored next time.
- **Sentence analysis:** drag-select Chinese text (or press **Phân tích câu**) to open the panel:
  original text with pinyin, a Vietnamese translation, the phrases in reading order with labels
  (chủ ngữ, động từ, tân ngữ, thời gian, nơi chốn…), one or two grammar notes, and a **Lưu** button per
  phrase. Hovering a phrase highlights its span in the text, including split patterns such as 还没…就.
  **Nghe / Nghe chậm** read the sentence with the device's Mandarin voice, if it has one.
- **Sổ từ:** search by Chinese, pinyin with or without tones, or Vietnamese with or without accents.
  Duplicates of the same word and reading are merged, keeping different meanings and example sentences.
  Delete entries or export UTF-8 CSV.
- **Ôn tập chương:** up to five saved or repeatedly looked-up words from the chapter, shown in their
  sentence. Recall, reveal, then answer **Quên / Khó / Nhớ / Dễ**.
- **Ôn tập hôm nay (spaced repetition):** in Sổ từ, review the words that are due plus up to 10 new
  ones. Scheduling uses FSRS (ts-fsrs), as in Anki; each answer shows when the word returns. The tab
  shows how many words are due. Keys: Space reveals, 1–4 answer.
- **Known words:** “Đã biết” in a word card, or “Tôi đã biết HSK 1–N” in Sổ từ. Saved words count as
  learning until their review interval reaches 21 days. Each chapter shows the share of words you know,
  new words by HSK level and the most frequent new words.
- **Hiển thị menu (reader):** pinyin for every word, only for unknown words, or hidden; tone colours;
  blue underline for new words and yellow for learning words. Word cards show the HSK 3.0 level.
- **Xuất Anki / Sao lưu:** Sổ từ exports an Anki import file (sentence and cloze included). The
  bookshelf downloads and restores a JSON backup of all local data. Traditional-character books are
  converted to simplified on import (option on the bookshelf).
- **Thuật ngữ (per book):** names, sects, places and cultivation ranks with your preferred Vietnamese
  rendering. They keep terms together when segmenting, show in cards, and are sent to Claude so it uses
  the same rendering. Notes should come from what you have already read, to avoid spoilers.

Labels in cards and panels always say where a meaning comes from: **Soạn sẵn** (sample),
**Thuật ngữ của bạn**, **Sổ từ**, **Từ điển Tiên Văn** (the small built-in list), **Từ điển CVDICT**, or
**AI · theo ngữ cảnh** (Claude or the local Ollama model).

## Privacy and the Claude integration

- Books, reading positions, the notebook and glossaries live in the browser's IndexedDB. They are
  never uploaded.
- The server only runs on `127.0.0.1` and keeps the key in its environment. It calls the fixed
  `https://api.anthropic.com` endpoint through the official `@anthropic-ai/sdk`.
- A lookup sends one sentence (max 300 characters), the previous sentence as context (max 600), and
  only the glossary entries that occur in them. Story text is marked as untrusted in the prompt.
- Responses use structured outputs and are validated on the server: phrases must be exact pieces of
  the sentence, refined segmentations must reproduce it exactly, and pinyin must fit the characters.
  Anything that does not match is dropped or reported as invalid.
- Server logs contain only method, path, status and timing, never story text.
- Requests time out (`CLAUDE_TIMEOUT_MS`) and errors are shown in Vietnamese without losing your place.

## Checks

```bash
npm run typecheck      # TypeScript
npm test               # unit tests (Vitest): segmentation & offsets, importers, server validation, vocab, sample
npm run build && npm run test:e2e   # browser flows in Chrome/Chromium via playwright-core
```

`test:e2e` uses an installed Chrome (set `CHROME_PATH` if it is not found) and starts two local
servers: one with no key, and one with a test-only fake Claude provider
(`TIEN_VAN_FAKE_PROVIDER=1`) that simulates good answers, a timeout and invalid data.
`npm run fixtures` regenerates `tests/fixtures/` and `sample/sample-chapter.txt`.

Live Claude calls are not covered by the automated checks. With a real key, check by hand:

1. Hover a word in an uploaded book: after a short pause the card shows a **Claude · theo ngữ cảnh**
   meaning and role line.
2. Select a sentence in an uploaded book: the panel shows a translation, phrases and notes, and the
   reader's word boundaries and pinyin follow Claude's segmentation.
3. If requests fail with a 400 mentioning fallbacks, set `CLAUDE_FALLBACKS=off` and restart.

## Project layout

```
server/        Express API (index.ts entry, app.ts routes, provider.ts Claude prompts + validation)
shared/        Types, limits and text helpers used by both sides
src/           React app (components/, lib/ for segmentation, importers, IndexedDB, vocab, speech)
src/sample/    Built-in sample chapter with authored explanations
sample/        The sample chapter as plain text
tests/         Vitest unit tests and fixtures; e2e/ browser checks
```

Limitations: PDFs are not imported (copy the text and use **Dán văn bản**); the offline dictionary is a
small starter list; segmentation without Claude relies on the browser's ICU dictionary plus the
cultivation-term list and your glossary.

Third-party licenses: see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Publishing as a website or phone app

`npm run build` produces `dist/`, a static site with relative paths: the reader, dictionary, grammar
notes and classic novels need no server. Upload `dist/` to any static host (GitHub Pages, Cloudflare
Pages, Netlify). The app is a PWA: on a phone, open the site and choose "Add to Home Screen" to
install it; after the first visit it works offline. On a static host the AI options are off (there is
no `/api` server), and the app says so.

Redistribution: CVDICT is CC BY-SA 4.0, so a public site must keep the credit shown at the bottom of
the bookshelf and in THIRD_PARTY_NOTICES.md, and the dictionary file must stay under CC BY-SA. The
classic novels are public domain.
