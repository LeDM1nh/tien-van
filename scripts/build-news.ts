// Builds the news shelves of the library from Chinese Wikinews (zh.wikinews.org), real news reports
// written by Wikinews contributors under Creative Commons Attribution (CC BY 2.5 for older articles,
// CC BY 4.0 since 2023). Every article keeps its date, title and a link to its pinned revision.
//
// Usage: npx tsx scripts/build-news.ts <cache-dir>
//   Downloads each pinned revision listed in NEWS (shared/classics.ts) into <cache-dir> (once, politely), cleans the
//   wikitext into paragraphs (templates, images, references and the source list removed), converts it
//   to simplified characters and writes public/data/classics/<id>.json.gz.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import * as OpenCC from 'opencc-js';
import { NEWS, WIKINEWS } from '../shared/classics.js';
import { textDifficulty } from '../src/lib/difficulty.js';
import { parseHsk } from '../src/lib/hsk.js';

export interface CleanArticle {
  date: string;
  paragraphs: string[];
}

/** Remove {{…}} templates (nested), keeping the text of {{w|link|text}} and {{wp|…}} links. */
function stripTemplates(s: string): string {
  let out = '';
  let i = 0;
  while (i < s.length) {
    if (s.startsWith('{{', i)) {
      let depth = 0;
      let j = i;
      for (; j < s.length; j++) {
        if (s.startsWith('{{', j)) {
          depth++;
          j++;
        } else if (s.startsWith('}}', j)) {
          depth--;
          j++;
          if (depth === 0) break;
        }
      }
      const inner = s.slice(i + 2, j - 1);
      const m = /^\s*(?:w|wp|zhw|wikipedia)\s*\|([^{}]*)$/i.exec(inner);
      if (m) {
        const parts = m[1].split('|').filter((p) => !p.includes('='));
        out += parts[parts.length - 1] ?? '';
      }
      i = j + 1;
    } else out += s[i++];
  }
  return out;
}

/** Remove [[File:…]] / [[Image:…]] / [[Category:…]] links, which may contain nested [[…]]. */
function stripMediaLinks(s: string): string {
  const re = /\[\[\s*(?:File|Image|文件|檔案|档案|图像|圖像|Category|分类|分類|:?[a-z]{2,3}(?:-[a-z]+)?):/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    let depth = 0;
    let j = m.index;
    for (; j < s.length; j++) {
      if (s.startsWith('[[', j)) {
        depth++;
        j++;
      } else if (s.startsWith(']]', j)) {
        depth--;
        j++;
        if (depth === 0) break;
      }
    }
    s = s.slice(0, m.index) + s.slice(j + 1);
    re.lastIndex = m.index;
  }
  return s;
}

const SOURCE_HEADING = /^=+\s*(?:消息[来來]源|[来來]源|[参參]考[资資]料|[参參]考[来來]源|[参參]考文[献獻]|外部[链鏈]接|相[关關]新[闻聞]|相[关關][报報][导導]|[资資]料[来來]源|新[闻聞][来來]源|引用|注[释釋]|Sources?)\s*=+\s*$/i;

/** Clean one Wikinews article's wikitext. Returns null when there is no {{date}} (not a news report). */
export function cleanWikinews(raw: string): CleanArticle | null {
  const dm = /\{\{\s*date\s*\|\s*([^}|]+?)\s*(?:\|[^}]*)?\}\}/i.exec(raw);
  if (!dm) return null;
  let s = raw.slice(dm.index + dm[0].length);
  s = s.replace(/<!--[\s\S]*?-->/g, '');
  s = s.replace(/<ref[^>/]*\/>/gi, '').replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, '');
  s = s.replace(/<(gallery|table|div class="references[^"]*")[\s\S]*?<\/(gallery|table|div)>/gi, '');
  // Body ends at the source list.
  const lines = s.split('\n');
  const end = lines.findIndex((l) => SOURCE_HEADING.test(l.trim()));
  s = (end >= 0 ? lines.slice(0, end) : lines).join('\n');
  s = stripMediaLinks(s);
  s = stripTemplates(s);
  s = s.replace(/\{\|[\s\S]*?\|\}/g, ''); // wiki tables
  s = s.replace(/\[\[([^\]|]*)\|([^\]]*)\]\]/g, '$2').replace(/\[\[([^\]]*)\]\]/g, '$1');
  s = s.replace(/\[(?:https?:)?\/\/\S+\s+([^\]]+)\]/g, '$1').replace(/\[(?:https?:)?\/\/\S+\]/g, '');
  s = s.replace(/'{2,}/g, '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '');
  s = s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
  s = s.replace(/__[A-Z]+__/g, '');
  const paragraphs = s
    .split('\n')
    .map((l) => l.replace(/^[*#:;]+\s*/, '').replace(/^=+\s*(.*?)\s*=+$/, '$1').replace(/[\u200b\s]+/g, ' ').trim())
    .filter((l) => l && /\p{Script=Han}/u.test(l) && !/^(?:thumb|right|left|\d+px)/i.test(l));
  return { date: dm[1].trim(), paragraphs };
}

export const newsUrl = (revid: number) => `${WIKINEWS}/w/index.php?oldid=${revid}`;

/** The credit line that ends every article (CC BY requires title, author, source, licence and changes). */
export function newsCredit(revid: number): string {
  return `— Nguồn: Wikinews tiếng Trung, các cộng tác viên Wikinews, ${newsUrl(revid)} · CC BY · đã bỏ ảnh, chú thích và danh sách nguồn, chuyển sang chữ giản thể.`;
}

async function fetchRevision(cache: string, revid: number): Promise<string> {
  const file = path.join(cache, `${revid}.txt`);
  if (existsSync(file)) return readFileSync(file, 'utf8');
  await new Promise((r) => setTimeout(r, 1000));
  const res = await fetch(`${WIKINEWS}/w/index.php?action=raw&oldid=${revid}`, { headers: { 'User-Agent': 'OfflineReaderLibraryBuilder/0.1' } });
  if (!res.ok) throw new Error(`revision ${revid}: HTTP ${res.status}`);
  const text = await res.text();
  writeFileSync(file, text);
  return text;
}

async function main() {
  const cache = process.argv[2];
  if (!cache) throw new Error('Usage: npx tsx scripts/build-news.ts <cache-dir>');
  mkdirSync(cache, { recursive: true });
  const root = path.resolve(import.meta.dirname, '..');
  const outDir = path.join(root, 'public', 'data', 'classics');
  const convert = OpenCC.Converter({ from: 'tw', to: 'cn' });
  const hsk = parseHsk(gunzipSync(readFileSync(path.join(root, 'public', 'data', 'hsk', 'hsk30.txt.gz'))).toString('utf8'));
  let allOk = true;
  for (const meta of NEWS) {
    const { articles, format, ...rest } = meta;
    const chapters: { title: string; paragraphs: string[] }[] = [];
    for (const a of articles) {
      const clean = cleanWikinews(await fetchRevision(cache, a.revid));
      if (!clean) throw new Error(`${a.title}: no {{date}}, not a news report`);
      if (format === 'articles') {
        chapters.push({ title: `${convert(a.title)}（${clean.date}）`, paragraphs: [...clean.paragraphs.map(convert), newsCredit(a.revid)] });
      } else {
        const topic = a.topic ?? '其他';
        let ch = chapters.find((c) => c.title === topic);
        if (!ch) chapters.push((ch = { title: topic, paragraphs: [] }));
        ch.paragraphs.push(`${convert(a.title)}（${clean.date}）`);
      }
    }
    if (format === 'headlines') {
      for (const ch of chapters) {
        const revs = articles.filter((a) => (a.topic ?? '其他') === ch.title).map((a) => newsUrl(a.revid));
        ch.paragraphs.push(`— Nguồn: tiêu đề các bài của Wikinews tiếng Trung, các cộng tác viên Wikinews · CC BY · chuyển sang chữ giản thể: ${revs.join(' ')}`);
      }
    }
    const gz = gzipSync(JSON.stringify({ ...rest, chapters }), { level: 9 });
    writeFileSync(path.join(outDir, `${meta.id}.json.gz`), gz);
    const d = textDifficulty(chapters.flatMap((c) => c.paragraphs), hsk);
    const ok = d.level === meta.level && chapters.length === meta.chapterCount;
    allOk &&= ok;
    console.log(`${ok ? 'ok ' : 'FIX'} ${meta.id}: ${chapters.length} chapters, level ${d.level} (recorded ${meta.level}), coverage ${d.coverage.join('/')}, ${(gz.length / 1e3).toFixed(0)} kB`);
  }
  if (!allOk) process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) await main();
