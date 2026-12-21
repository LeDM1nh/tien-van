# Third-party software and data

Tiên Văn bundles these packages into the browser app or uses them on the local server.
All are installed from npm; see each package for its full license text.

| Package | Use | License |
|---|---|---|
| react, react-dom | UI | MIT |
| pinyin-pro | Context-aware tone-marked pinyin (includes its word/polyphone data) | MIT |
| hanviet-pinyin-words | Hán Việt (Sino-Vietnamese) readings by pinyin | MIT |
| opencc-js (cn → t) | Simplified → traditional conversion so Hán Việt data can be looked up | MIT AND Apache-2.0 |
| mammoth | DOCX → HTML in the browser | BSD-2-Clause |
| jszip | Reading EPUB (zip) files | MIT (dual MIT / GPL-3.0; used under MIT) |
| idb | IndexedDB wrapper | ISC |
| express | Local API server | MIT |
| @anthropic-ai/sdk | Official Anthropic API client | MIT |
| zod | Request/response validation | MIT |

Word segmentation uses the browser's built-in `Intl.Segmenter` (ICU dictionary), so no extra
segmentation data is bundled.

The offline Vietnamese word list (`src/lib/dict.ts`), the sample chapter (`src/sample/sample.ts`,
`sample/sample-chapter.txt`) and the test fixtures are original content written for this project.
