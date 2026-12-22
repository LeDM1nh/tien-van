// Lists every fixed example sentence in the lessons as "key<TAB>sentence" lines, the input of
// scripts/build-sentence-audio.py. Usage: npx tsx scripts/list-sentence-audio.ts > /tmp/sentences.tsv
import { BUILDERS } from '../src/data/builders';
import { EVERYDAY } from '../src/data/everyday';
import { SENTENCE_LEVELS } from '../src/data/sentences';
import { sentenceKey } from '../src/lib/ttsKey';

export function lessonSentences(): string[] {
  const out = new Set<string>();
  for (const level of SENTENCE_LEVELS) for (const p of level.patterns) for (const e of p.examples) out.add(e.zh.replace(/\//g, '').trim());
  for (const g of [...EVERYDAY, ...BUILDERS]) for (const w of g.words) if (w.example) out.add(w.example.zh.trim());
  return [...out];
}

if (process.argv[1]?.endsWith('list-sentence-audio.ts')) {
  for (const s of lessonSentences()) console.log(`${sentenceKey(s)}\t${s}`);
}
