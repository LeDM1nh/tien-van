// Builds public/data/pos/jieba-pos.txt.gz: one "word<TAB>class" line per word, from the jieba
// dictionary (https://github.com/fxsjy/jieba, MIT licence, © 2013 Sun Junyi).
// Usage: npx tsx scripts/build-pos.ts <path-to-jieba/dict.txt>
// Classes are a coarse version of jieba's tags, used for the sentence-structure view:
//   n noun · s place word · f locative · t time · v verb · a adjective/state · d adverb · p preposition
//   c conjunction · u particle · r pronoun · m numeral · q measure word · y modal particle · i idiom/set phrase
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';

const MAP: Record<string, string> = {
  n: 'n', nr: 'n', ns: 'n', nt: 'n', nz: 'n', nrt: 'n', nrfg: 'n', ng: 'n', j: 'n', g: 'n',
  s: 's', f: 'f', t: 't', tg: 't',
  v: 'v', vn: 'v', vg: 'v', vi: 'v', vd: 'v', vq: 'v',
  a: 'a', ad: 'a', an: 'a', ag: 'a', z: 'a', b: 'a',
  d: 'd', dg: 'd', df: 'd',
  p: 'p', c: 'c',
  u: 'u', ul: 'u', uj: 'u', uz: 'u', ug: 'u', uv: 'u', ud: 'u',
  r: 'r', rr: 'r', rz: 'r', rg: 'r',
  m: 'm', mq: 'm', mg: 'm', q: 'q',
  y: 'y', e: 'y', o: 'y',
  i: 'i', l: 'i',
};

export function buildPos(dictText: string): string {
  const out: string[] = [];
  for (const line of dictText.split('\n')) {
    const [word, , tag] = line.trim().split(/\s+/);
    if (!word || !tag || !/^\p{Script=Han}{1,8}$/u.test(word)) continue;
    const cls = MAP[tag];
    if (cls) out.push(`${word}\t${cls}`);
  }
  return out.join('\n') + '\n';
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  const src = process.argv[2];
  if (!src) throw new Error('Usage: npx tsx scripts/build-pos.ts <jieba/dict.txt>');
  const outDir = path.resolve(import.meta.dirname, '..', 'public', 'data', 'pos');
  mkdirSync(outDir, { recursive: true });
  const text = buildPos(readFileSync(src, 'utf8'));
  const gz = gzipSync(text, { level: 9 });
  writeFileSync(path.join(outDir, 'jieba-pos.txt.gz'), gz);
  console.log(`${text.split('\n').length - 1} words, ${(gz.length / 1e6).toFixed(2)} MB`);
}
