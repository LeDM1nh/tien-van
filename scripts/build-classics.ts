// Builds the classic-novel library in public/data/classics/ from Project Gutenberg plain-text editions.
//
// Usage: npx tsx scripts/build-classics.ts <dir-with-gutenberg-clones>
//
// The source texts are the Project Gutenberg eBooks mirrored by the GITenberg project on GitHub
// (one repository per book, pinned below). The novels themselves are centuries old and in the
// public domain; Project Gutenberg marks these editions "Public domain in the USA". In line with
// the Project Gutenberg licence, the Gutenberg header, footer and licence text are stripped, so
// what remains is the public-domain text alone. The text is converted from traditional to
// simplified characters, re-flowed into paragraphs and split into chapters (回).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import * as OpenCC from 'opencc-js';
import { CLASSICS, type ClassicMeta } from '../shared/classics.js';

export interface ClassicBook extends ClassicMeta {
  chapters: { title: string; paragraphs: string[] }[];
}

const DIGITS: Record<string, number> = { 零: 0, 〇: 0, '○': 0, 一: 1, 二: 2, 两: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };

/** 一百二十 → 120, 四十五 → 45, 十 → 10, 一○ → 10. Returns NaN for anything else. */
export function parseChineseNumber(s: string): number {
  // Positional style used by some editions: 一○ = 10, 一一 = 11, 一○○ = 100.
  if (s.length > 1 && !/[十百]/.test(s)) {
    let v = 0;
    for (const ch of s) {
      if (!(ch in DIGITS)) return NaN;
      v = v * 10 + DIGITS[ch];
    }
    return v;
  }
  let total = 0;
  let cur = 0;
  for (const ch of s) {
    if (ch in DIGITS) cur = DIGITS[ch];
    else if (ch === '十') {
      total += (cur || 1) * 10;
      cur = 0;
    } else if (ch === '百') {
      total += (cur || 1) * 100;
      cur = 0;
    } else return NaN;
  }
  return total + cur;
}

const HEADING = /^[\s\u3000]*(?:(第([一二三四五六七八九十百零〇○两兩]+)回)|(楔子))(?=$|[\s\u3000:：])[\s\u3000:：]*(.*)$/;

/** Strip the Project Gutenberg header and footer, keeping only the book text. */
export function stripGutenberg(raw: string): string {
  const text = raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const start = text.search(/^\*\*\* ?START OF (THIS|THE) PROJECT GUTENBERG.*$/m);
  let body = start >= 0 ? text.slice(text.indexOf('\n', start) + 1) : text;
  const end = body.search(/^(\*\*\* ?END OF (THIS|THE) PROJECT GUTENBERG|End of (the )?Project Gutenberg)/im);
  if (end >= 0) body = body.slice(0, end);
  return body.replace(/^\s*Produced by .*$/m, '');
}

/**
 * Turn hard-wrapped Gutenberg lines into chapters of paragraphs. A blank line or an indented line
 * starts a new paragraph; an unindented line continues the previous one. Chapter headings must
 * come in order (楔子 first, then 第一回, 第二回 …), which ignores in-text mentions like 第四回中.
 */
export function toChapters(body: string, convert: (s: string) => string): { title: string; paragraphs: string[] }[] {
  const lines = body
    .replace(/．/g, '。')
    .replace(/﹔/g, '；')
    .replace(/﹕/g, '：')
    .split('\n');
  const chapters: { title: string; paragraphs: string[] }[] = [];
  let expected = 1;
  let para = '';
  const flush = () => {
    const p = para.replace(/[\s\u3000]+/g, '').trim();
    if (p && chapters.length) chapters[chapters.length - 1].paragraphs.push(...splitLong(convert(p)));
    para = '';
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const m = line.trim().length <= 60 ? HEADING.exec(line) : null;
    const n = m?.[2] ? parseChineseNumber(m[2]) : m?.[3] ? 0 : NaN;
    if (m && (n === expected || (n === 0 && chapters.length === 0))) {
      flush();
      let title = (m[4] ?? '').trim();
      if (!title) {
        // Some editions put the couplet title on the next non-blank line.
        let j = i + 1;
        while (j < lines.length && !lines[j].trim()) j++;
        const next = lines[j]?.trim() ?? '';
        if (next && next.length <= 40 && !/[。！？]/.test(next) && !HEADING.test(next)) {
          title = next;
          i = j;
        }
      }
      // A few headings run straight into the chapter text: "…痴公子余痛触前情 話說賈雨村剛欲過渡，".
      const runOn = /^(.*?)\s+((?:話說|话说|却說|却说|且說|且说).*)$/.exec(title);
      if (runOn) {
        title = runOn[1];
        para = runOn[2];
      }
      const label = m[1] ?? m[3];
      chapters.push({ title: convert(`${label} ${title.replace(/[\s\u3000]+/g, ' ')}`.trim()), paragraphs: [] });
      if (n > 0) expected = n + 1;
      continue;
    }
    if (/^\s*-{5,}\s*$/.test(line)) continue;
    if (!line.trim()) {
      flush();
      continue;
    }
    if (/^(\u3000|\s{2,})/.test(line)) flush();
    para += line;
  }
  flush();
  return chapters.filter((c) => c.paragraphs.length > 0);
}

/** Break very long paragraphs (some chapters have no paragraph marks) at sentence ends. */
export function splitLong(p: string, max = 600): string[] {
  if (p.length <= max) return [p];
  const out: string[] = [];
  let cur = '';
  for (const piece of p.match(/[^。！？]*[。！？]+[”’」』"']*|[^。！？]+$/g) ?? [p]) {
    if (cur.length >= max / 2 && cur.length + piece.length > max) {
      out.push(cur);
      cur = '';
    }
    cur += piece;
  }
  if (cur) out.push(cur);
  return out;
}

function main() {
  const srcDir = process.argv[2];
  if (!srcDir) {
    console.error('Usage: npx tsx scripts/build-classics.ts <dir-with-gutenberg-clones>');
    process.exit(1);
  }
  const outDir = path.resolve(import.meta.dirname, '..', 'public', 'data', 'classics');
  mkdirSync(outDir, { recursive: true });
  const convert = OpenCC.Converter({ from: 'tw', to: 'cn' });
  for (const meta of CLASSICS) {
    const file = path.join(srcDir, `pg${meta.gutenbergId}`, `${meta.gutenbergId}-0.txt`);
    const chapters = toChapters(stripGutenberg(readFileSync(file, 'utf8')), convert);
    if (chapters.length !== meta.chapterCount) {
      throw new Error(`${meta.id}: expected ${meta.chapterCount} chapters, found ${chapters.length}`);
    }
    const book: ClassicBook = { ...meta, chapters };
    const gz = gzipSync(JSON.stringify(book), { level: 9 });
    writeFileSync(path.join(outDir, `${meta.id}.json.gz`), gz);
    const chars = chapters.reduce((n, c) => n + c.paragraphs.reduce((m, p) => m + p.length, 0), 0);
    const tiny = chapters.filter((c) => c.paragraphs.length < 5).map((c) => c.title);
    console.log(`${meta.id}: ${chapters.length} chapters, ${chars} chars, ${(gz.length / 1e6).toFixed(2)} MB${tiny.length ? `, short: ${tiny.join(' | ')}` : ''}`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) main();
