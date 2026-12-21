// Builds public/data/hsk/hsk30.txt.gz: one "word<TAB>level" line per word of the new HSK 3.0
// syllabus (levels 1–6, and 7 for the combined 7–9 band).
// Source: complete.min.json from Complete HSK Vocabulary (https://github.com/drkameleon/complete-hsk-vocabulary,
// commit 7ac65bf1a6387d35f1ade478906172a19311c7f9), MIT License, © 2026 Yanis Zafirópulos.
// Only the word and its new-HSK level are kept: no meanings (those come from CC-CEDICT) are copied.
// Usage: npx tsx scripts/build-hsk.ts <path-to-complete.min.json>
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';

interface Entry {
  s: string;
  l: string[];
}

export function buildHsk(json: string): string {
  const best = new Map<string, number>();
  for (const e of JSON.parse(json) as Entry[]) {
    if (!e.s || !/^\p{Script=Han}{1,8}$/u.test(e.s)) continue;
    for (const l of e.l ?? []) {
      const m = /^n([1-7])$/.exec(l);
      if (!m) continue;
      const lv = Number(m[1]);
      if (!best.has(e.s) || lv < best.get(e.s)!) best.set(e.s, lv);
    }
  }
  return [...best].sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0], 'zh')).map(([w, l]) => `${w}\t${l}`).join('\n') + '\n';
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  const src = process.argv[2];
  if (!src) throw new Error('Usage: npx tsx scripts/build-hsk.ts <complete.min.json>');
  const outDir = path.resolve(import.meta.dirname, '..', 'public', 'data', 'hsk');
  mkdirSync(outDir, { recursive: true });
  const text = buildHsk(readFileSync(src, 'utf8'));
  const gz = gzipSync(text, { level: 9 });
  writeFileSync(path.join(outDir, 'hsk30.txt.gz'), gz);
  console.log(`${text.split('\n').length - 1} words, ${(gz.length / 1e3).toFixed(0)} kB`);
}
