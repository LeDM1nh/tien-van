// Split plain text into chapters and paragraphs without changing any characters inside a paragraph.
import type { ImportedChapter } from './types';

const CN_NUM = '0-9０-９零〇一二三四五六七八九十百千万两';
export const CHAPTER_HEADING = new RegExp(
  `^\\s*(?:(?:第[${CN_NUM}]+[章节回卷集部篇])|序章|序言|楔子|引子|尾声|番外|后记|终章|Chapter\\s+\\d+)(?:[\\s:：、.．-].{0,40}|.{0,30})?$`,
  'i',
);

export function isChapterHeading(line: string): boolean {
  const t = line.trim();
  return t.length > 0 && t.length <= 50 && !/[。！？!?，,]$/.test(t) && CHAPTER_HEADING.test(t);
}

/** Paragraphs = non-empty lines (trimmed of indentation and full-width spaces at the edges). */
export function toParagraphs(text: string): string[] {
  return text
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((l) => l.replace(/^[\s\u3000]+|[\s\u3000]+$/g, ''))
    .filter((l) => l.length > 0);
}

export function splitChapters(text: string, fallbackTitle: string): ImportedChapter[] {
  const paragraphs = toParagraphs(text);
  const chapters: ImportedChapter[] = [];
  let current: ImportedChapter | null = null;
  const preface: string[] = [];
  for (const p of paragraphs) {
    if (isChapterHeading(p)) {
      current = { title: p, paragraphs: [] };
      chapters.push(current);
    } else if (current) current.paragraphs.push(p);
    else preface.push(p);
  }
  if (!chapters.length) return [{ title: fallbackTitle, paragraphs: preface }];
  if (preface.length) chapters.unshift({ title: 'Mở đầu', paragraphs: preface });
  return chapters.filter((c) => c.paragraphs.length > 0 || c.title);
}

export interface Block {
  kind: 'h' | 'p';
  text: string;
}

/**
 * Group document blocks into chapters. Headings (or clear Chinese chapter lines) start chapters.
 * `startTitle` names content before the first heading.
 */
export function blocksToChapters(blocks: Block[], startTitle: string): ImportedChapter[] {
  const chapters: ImportedChapter[] = [];
  let current: ImportedChapter | null = null;
  for (const b of blocks) {
    const text = b.text.replace(/^[\s\u3000]+|[\s\u3000]+$/g, '');
    if (!text) continue;
    if (b.kind === 'h' || isChapterHeading(text)) {
      if (current && current.paragraphs.length === 0 && b.kind === 'h' && current.title === startTitle) {
        current.title = text; // first heading names the leading chapter
        continue;
      }
      current = { title: text, paragraphs: [] };
      chapters.push(current);
    } else {
      if (!current) {
        current = { title: startTitle, paragraphs: [] };
        chapters.push(current);
      }
      current.paragraphs.push(text);
    }
  }
  return chapters;
}
