# Tiên Văn compared with other Chinese reading tools

Reviewed on 2026-12-21 against Du Chinese, Pleco, LingQ, Readibu, the Zhongwen browser extension and
open-source projects on GitHub (Complete HSK Vocabulary, ts-fsrs, OpenCC). The goal was to find what
Vietnamese learners reading Chinese novels in Tiên Văn miss compared with those tools, and to fix the
gaps that fit a free, browser-only app.

## What Tiên Văn already does better

- **Vietnamese first.** CVDICT meanings, Hán Việt readings for every word and name, and grammar notes
  in Vietnamese. None of the tools above explain Chinese in Vietnamese.
- **Novel-oriented.** Chapter splitting, name and sect detection (林风 → Lâm Phong), per-book
  glossaries and the four classic novels built in. Readibu is the only competitor aimed at novels, and
  it is English-only.
- **Sentence structure and literal gloss** without any account or API key, plus optional Claude or a
  local Ollama model for contextual meanings.
- **Private and free.** Everything stays in the browser.

## Gaps found (before this branch)

| # | Gap | Who does it | Why it matters for learners | Status |
|---|-----|-------------|-----------------------------|--------|
| 1 | No spaced repetition. The only review was 5 words per chapter with a yes/no answer and no schedule. | Pleco flashcards, LingQ SRS, Du Chinese flashcards, Anki | Saved words are forgotten without timed reviews; SRS is the most proven way to keep vocabulary. | **Fixed:** FSRS review for the whole notebook. |
| 2 | No known-word tracking. Every word looked the same, whether learned or not. | LingQ (blue/yellow words), Readibu, Du Chinese | Learners need to see which words are new, and how much of a text they already understand (the "98% known words" rule for extensive reading). | **Fixed:** known/learning/new status, colours, chapter % known. |
| 3 | Pinyin always on for every word. | Du Chinese and Readibu let you hide pinyin or show it only for unknown words | Always-on pinyin becomes a crutch; reading characters is the skill being learned. | **Fixed:** pinyin for all / only unknown words / none. |
| 4 | No HSK levels. | Du Chinese, Pleco, Readibu, HSK lists on GitHub | Learners follow HSK; knowing a word's level helps decide what to learn first and how hard a chapter is. | **Fixed:** HSK 3.0 badge in cards, new words by level per chapter. |
| 5 | No tone colours. | Pleco, Zhongwen, MDBG, Du Chinese | Colour makes tones visible; Vietnamese learners often mix up tones 2/3 and 1/4. | **Fixed:** optional tone colours on pinyin. |
| 6 | CSV only; no Anki export. | Zhongwen (Anki/Skritter export), Pleco | Many learners already review in Anki on their phone. | **Fixed:** Anki import file with example and cloze sentence. |
| 7 | No backup. Data lives only in IndexedDB, which browsers can clear. | LingQ/Du Chinese sync to accounts | Losing months of saved words and progress is the worst failure for a local-first app. | **Fixed:** download/restore a JSON backup. |
| 8 | Traditional-character books were read as-is, but grammar rules, names, HSK and glossaries only know simplified. | Pleco, Du Chinese, Zhongwen support both scripts | Many web novels are published in traditional characters. | **Fixed:** automatic traditional → simplified on import (can be switched off). |
| 9 | No stroke order or character decomposition. | Pleco, Hanzi Writer, Make Me a Hanzi | Helps writing and remembering characters. | Not done: the best data (Make Me a Hanzi) is under the Arphic Public License / LGPL, and drawing needs an extra library; worth a separate decision. |
| 10 | No graded (levelled) texts for beginners. | Du Chinese, Mandarin Companion | Absolute beginners find xianxia novels too hard. | Not done: needs licensed or original content. The chapter "% known" and HSK breakdown now help learners pick chapters. |
| 11 | No audio narration; speech depends on the device's Mandarin voice. | Du Chinese (recorded audio) | Listening while reading. | Not done: needs recordings or a TTS service; the browser voice remains. |
| 12 | No account sync between devices. | LingQ, Du Chinese, Pleco | Reading on phone and computer. | Partly covered by backup/restore; real sync needs a server. |

## Sources

- Du Chinese: https://duchinese.net/ and its guide https://duchinese.net/blog/2021/04/14/welcome-to-du-chinese/
- Du Chinese review (features: pinyin toggle, HSK levels, flashcards): https://www.alllanguageresources.com/du-chinese-review
- Zhongwen extension (hover dictionary, word list export to Anki/Skritter, tone colours): https://github.com/cschiller/zhongwen/wiki
- LingQ / Readibu / Pleco feature descriptions: their app store pages and websites.
- Complete HSK Vocabulary (MIT): https://github.com/drkameleon/complete-hsk-vocabulary
- ts-fsrs (MIT): https://github.com/open-spaced-repetition/ts-fsrs
- OpenCC / opencc-js (Apache-2.0 / MIT): https://github.com/nk2028/opencc-js
