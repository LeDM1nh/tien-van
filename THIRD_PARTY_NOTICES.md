# Third-party software and data

Tiên Văn bundles these packages into the browser app or uses them on the local server.
All are installed from npm; see each package for its full license text.

| Package | Use | License |
|---|---|---|
| react, react-dom | UI | MIT |
| pinyin-pro | Context-aware tone-marked pinyin (includes its word/polyphone data) | MIT |
| hanviet-pinyin-words | Hán Việt (Sino-Vietnamese) readings by pinyin | MIT |
| opencc-js (cn → t, tw → cn) | Simplified → traditional for Hán Việt lookups; traditional → simplified when building the classics | MIT AND Apache-2.0 |
| mammoth | DOCX → HTML in the browser | BSD-2-Clause |
| jszip | Reading EPUB (zip) files | MIT (dual MIT / GPL-3.0; used under MIT) |
| idb | IndexedDB wrapper | ISC |
| express | Local API server | MIT |
| @anthropic-ai/sdk | Official Anthropic API client | MIT |
| zod | Request/response validation | MIT |
| hanzi-writer | Stroke-order animation and writing practice | MIT |
| ts-fsrs | FSRS spaced-repetition scheduler for the notebook review | MIT |

Word segmentation uses the browser's built-in `Intl.Segmenter` (ICU dictionary), so no extra
segmentation data is bundled.

The offline Vietnamese word list (`src/lib/dict.ts`), the sample chapter (`src/sample/sample.ts`,
`sample/sample-chapter.txt`) and the test fixtures are original content written for this project.


## Data files

### CVDICT (`public/data/cvdict/CVDICT.u8.gz`)

Từ điển Hán Việt CVDICT, © Phong Phan, https://github.com/ph0ngp/CVDICT (commit
c379d909e308343a247e51619f7839a2060a271c, version 1.0.1). Licensed under the Creative Commons
Attribution-ShareAlike 4.0 International License, https://creativecommons.org/licenses/by-sa/4.0/.
Based on CC-CEDICT (https://www.mdbg.net/chinese/dictionary?page=cc-cedict), itself CC BY-SA 4.0;
CEDICT © 1997, 1998 Paul Andrew Denisowski. The file is redistributed unmodified (only gzip-compressed)
and keeps its own licence header; it remains under CC BY-SA 4.0. The app code that reads it is not
a derivative of the data.

### Classic novels (`public/data/classics/*.json.gz`)

西游记 (Wu Cheng'en), 三国演义 (Luo Guanzhong), 水浒传 (Shi Nai'an, 70-chapter edition) and 红楼梦
(Cao Xueqin) are public-domain works. The texts come from Project Gutenberg eBooks #23962, #23950,
#23863 and #24264 ("Public domain in the USA"), via the GITenberg mirrors on GitHub at the commits
listed in `shared/classics.ts`. `scripts/build-classics.ts` removes the Project Gutenberg header,
footer and licence, as that licence requires for redistribution without the Project Gutenberg
trademark, then converts the text to simplified characters, re-flows paragraphs and splits chapters.
Project Gutenberg is not associated with this app.

### Later works (`public/data/classics/chenlun`, `nahan`, `zhaohua`, `laocan` `.json.gz`)

沉沦 (1921) by Yu Dafu (郁达夫, 1896–1945); 呐喊 (1923) and 朝花夕拾 (1928) by Lu Xun (鲁迅, 1881–1936);
老残游记 (1907) by Liu E (刘鹗, 1857–1909). All authors died more than 50 years ago, so the works are in the
public domain in Vietnam and China, and all were published before 1931, so they are in the public domain
in the USA. The texts come from Project Gutenberg eBooks #27636, #27166, #25271 and #25124 via the
GITenberg mirrors on GitHub (commits in `shared/classics.ts`). `scripts/build-library.ts` removes the
Project Gutenberg header, footer and licence, removes the explanatory notes (注释) that a later edition
appended to the Lu Xun stories (they are not the author's text), and converts to simplified characters.

### News (`public/data/classics/news-*.json.gz`)

Real news reports from Chinese Wikinews (维基新闻, https://zh.wikinews.org), written by Wikinews
contributors. Wikinews text is licensed under Creative Commons Attribution: CC BY 2.5
(https://creativecommons.org/licenses/by/2.5/) for older articles and CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/) for later ones. Each article is pinned to a revision in
`shared/classics.ts`; its page history lists the authors. Changes made by `scripts/build-news.ts`: images,
infoboxes, references and the source list were removed, wiki markup was turned into plain paragraphs,
and the text was converted to simplified characters. The wording itself was not changed. Every article
in the app ends with a credit line naming Wikinews, the revision link, the licence and these changes.
Wikinews® is a trademark of the Wikimedia Foundation; Tiên Văn is not affiliated with or endorsed by it.

### Word classes (`public/data/pos/jieba-pos.txt.gz`)

Built by `scripts/build-pos.ts` from `jieba/dict.txt` in jieba (https://github.com/fxsjy/jieba,
commit 67fa2e36e72f69d9134b8a1037b83fbb070b9775), MIT License, Copyright (c) 2013 Sun Junyi. Only
each word and a coarse version of its part-of-speech tag are kept.

### HSK 3.0 levels (`public/data/hsk/hsk30.txt.gz`)

Built by `scripts/build-hsk.ts` from `complete.min.json` in Complete HSK Vocabulary
(https://github.com/drkameleon/complete-hsk-vocabulary, commit 7ac65bf1a6387d35f1ade478906172a19311c7f9),
MIT License, Copyright (c) 2026 Yanis Zafirópulos. Only each word and its new-HSK (3.0) level are kept;
the list's English meanings (from CC-CEDICT) are not copied. Level 7 stands for the combined 7–9 band.

### Stroke data (not bundled)

The stroke-order dialog downloads one file per character from `hanzi-writer-data`
(https://github.com/chanind/hanzi-writer-data) through jsDelivr when a learner opens it. That data
comes from Make Me a Hanzi (https://github.com/skishore/makemeahanzi), derived from fonts by Arphic
Technology, and is licensed under the Arphic Public License. Tiên Văn does not copy or redistribute it,
and credits it in the dialog.
