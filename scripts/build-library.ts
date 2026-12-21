// Builds the modern and graded parts of the library in public/data/classics/, and checks the HSK
// difficulty recorded for every work (including the classics built by build-classics.ts).
//
// Usage: npx tsx scripts/build-library.ts <dir-with-gutenberg-clones>
//   <dir>/pg27166/27166-0.txt etc. — clones of the GITenberg repositories pinned in shared/classics.ts.
//
// Modern texts: the Project Gutenberg header, footer and licence are removed (as that licence requires
// for redistribution without the trademark), the text is converted to simplified characters, re-flowed
// into paragraphs and split at the story titles listed in shared/classics.ts.
// Graded stories: content/graded/*.txt, original text written for this project, split at 第…章 lines.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import * as OpenCC from 'opencc-js';
import { CLASSICS, GRADED, MODERN } from '../shared/classics.js';
import { splitChapters } from '../src/lib/importers/chapters.js';
import { textDifficulty } from '../src/lib/difficulty.js';
import { parseHsk } from '../src/lib/hsk.js';
import { splitLong, stripGutenberg } from './build-classics.js';

type Chapter = { title: string; paragraphs: string[] };

const norm = (s: string) => s.replace(/[\s\u3000\r]+/g, '');

/**
 * Split a hard-wrapped Gutenberg text at the given titles (each a line of its own, in order). A blank
 * line or an indented line starts a paragraph. In texts where every line is indented and lines are
 * separated by single blank lines, only two or more blank lines end a paragraph.
 */
export function splitAtTitles(body: string, titles: string[], convert: (s: string) => string): Chapter[] {
  const lines = body.replace(/\r/g, '').split('\n');
  const filled = lines.filter((l) => l.trim());
  const doubleSpaced = filled.filter((l) => /^\s/.test(l)).length > 0.9 * filled.length;
  // Hard-wrap width: a line clearly shorter than this that ends a sentence also ends its paragraph.
  const widths = filled.map((l) => l.trim().length).sort((a, b) => a - b);
  const wrap = widths[Math.floor(widths.length * 0.9)] ?? 0;
  const starts: number[] = [];
  let from = 0;
  for (const t of titles) {
    const i = lines.findIndex((l, j) => j >= from && norm(l) === norm(t));
    if (i < 0) throw new Error(`title not found: ${t}`);
    starts.push(i);
    from = i + 1;
  }
  return titles.map((t, k) => {
    let chunk = lines.slice(starts[k] + 1, k + 1 < starts.length ? starts[k + 1] : lines.length);
    // The 呐喊 edition appends a later editor's notes (□注释) to each story: not Lu Xun's text, dropped.
    const notes = chunk.findIndex((l) => /^\s*□?[注註][释釋][︰:：]?\s*$/.test(l));
    if (notes >= 0) chunk = chunk.slice(0, notes);
    const paragraphs: string[] = [];
    let para = '';
    let blanks = 0;
    let last = '';
    const flush = () => {
      const p = para
        .replace(/[\s\u3000]+/g, '')
        .replace(/[〔【\[][0-9０-９]+[〕】\]]/g, '') // footnote markers
        .replace(/(?<=[”。！？，])[１-９]/g, '')
        .replace(/[\u3041-\u3096\u309D\u309E\u30FD\u30FE]/g, '') // kana used as note markers
        .replace(/﹝《[^》]+》﹞/g, '');
      if (p && norm(p) !== norm(t) && !/^著者[:：]/.test(p) && !/^(打字|输入|輸入)[:：]/.test(p) && !/^[一二三四五六七八九十]+月[一二三四五六七八九十]+日。?$/.test(p)) {
        paragraphs.push(...splitLong(convert(p.replace(/．/g, '。').replace(/﹔/g, '；').replace(/﹕/g, '：').replace(/︰/g, '：'))));
      }
      para = '';
    };
    for (const line of chunk) {
      if (!line.trim()) {
        blanks++;
        const shortEnd = last.length < wrap - 2 && /[。！？”…）」』]$/.test(last);
        if (!doubleSpaced || blanks >= 2 || shortEnd) flush();
        continue;
      }
      if (!doubleSpaced && /^(\u3000|\s{2,})/.test(line)) flush();
      blanks = 0;
      last = line.trim();
      para += line;
    }
    flush();
    return { title: convert(t.replace(/[《》]/g, '')), paragraphs };
  });
}

function main() {
  const srcDir = process.argv[2];
  if (!srcDir) throw new Error('Usage: npx tsx scripts/build-library.ts <dir-with-gutenberg-clones>');
  const root = path.resolve(import.meta.dirname, '..');
  const outDir = path.join(root, 'public', 'data', 'classics');
  mkdirSync(outDir, { recursive: true });
  const convert = OpenCC.Converter({ from: 'tw', to: 'cn' });
  const hsk = parseHsk(gunzipSync(readFileSync(path.join(root, 'public', 'data', 'hsk', 'hsk30.txt.gz'))).toString('utf8'));
  const write = (meta: object & { id: string }, chapters: Chapter[]) => {
    const gz = gzipSync(JSON.stringify({ ...meta, chapters }), { level: 9 });
    writeFileSync(path.join(outDir, `${meta.id}.json.gz`), gz);
    return gz.length;
  };
  const report = (meta: { id: string; level: number; chapterCount: number }, chapters: Chapter[], bytes?: number) => {
    const d = textDifficulty(chapters.flatMap((c) => c.paragraphs), hsk);
    const ok = d.level === meta.level && chapters.length === meta.chapterCount;
    console.log(`${ok ? 'ok ' : 'FIX'} ${meta.id}: ${chapters.length} chapters, level ${d.level} (recorded ${meta.level}), coverage ${d.coverage.join('/')}${bytes ? `, ${(bytes / 1e3).toFixed(0)} kB` : ''}`);
    return ok;
  };
  let allOk = true;
  for (const meta of MODERN) {
    const file = path.join(srcDir, `pg${meta.gutenbergId}`, `${meta.gutenbergId}-0.txt`);
    const { titles, ...rest } = meta;
    const chapters = splitAtTitles(stripGutenberg(readFileSync(file, 'utf8')), titles, convert);
    allOk = report(meta, chapters, write(rest, chapters)) && allOk;
  }
  for (const meta of GRADED) {
    const { file, ...rest } = meta;
    const chapters = splitChapters(readFileSync(path.join(root, 'content', 'graded', file), 'utf8'), meta.titleZh);
    allOk = report(meta, chapters, write(rest, chapters)) && allOk;
  }
  for (const meta of CLASSICS) {
    const f = path.join(outDir, `${meta.id}.json.gz`);
    if (!existsSync(f)) continue;
    allOk = report(meta, JSON.parse(gunzipSync(readFileSync(f)).toString('utf8')).chapters) && allOk;
  }
  if (!allOk) process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) main();
