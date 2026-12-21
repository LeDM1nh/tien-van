// Builds public/data/audio/audio-cmn.txt.gz: the list of human recordings available in audio-cmn
// (github.com/hugolpz/audio-cmn, CC BY-SA 4.0) at the commit pinned in src/lib/humanAudio.ts. The
// recordings themselves are not bundled; the app streams the one it needs.
//
// Usage: git -C <audio-cmn clone> -c core.quotepath=off ls-tree -r --name-only HEAD 24k-abr/ > list.txt
//        npx tsx scripts/build-audio-index.ts list.txt
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';

/** "24k-abr/hsk/cmn-工程师.mp3" → "w\t工程师"; "24k-abr/syllabs/cmn-ma1.mp3" → "s\tma1". */
export function indexLines(files: string[]): string[] {
  const words: string[] = [];
  const syllables: string[] = [];
  for (const f of files) {
    const w = /^24k-abr\/hsk\/cmn-([\p{Script=Han}_]+)\.mp3$/u.exec(f.trim());
    if (w) words.push(w[1]);
    const s = /^24k-abr\/syllabs\/cmn-([a-zü]+[1-5])\.mp3$/.exec(f.trim());
    if (s) syllables.push(s[1]);
  }
  return [...words.sort().map((x) => `w\t${x}`), ...syllables.sort().map((x) => `s\t${x}`)];
}

function main() {
  const list = process.argv[2];
  if (!list) throw new Error('Usage: npx tsx scripts/build-audio-index.ts <file-list>');
  const lines = indexLines(readFileSync(list, 'utf8').split('\n'));
  const out = path.resolve(import.meta.dirname, '..', 'public', 'data', 'audio');
  mkdirSync(out, { recursive: true });
  const gz = gzipSync(lines.join('\n') + '\n', { level: 9 });
  writeFileSync(path.join(out, 'audio-cmn.txt.gz'), gz);
  console.log(`${lines.filter((l) => l.startsWith('w')).length} words/patterns, ${lines.filter((l) => l.startsWith('s')).length} syllables, ${(gz.length / 1e3).toFixed(0)} kB`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) main();
