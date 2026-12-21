import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { importFile, importPasted, ImportError } from '../src/lib/importers';
import { decodeText } from '../src/lib/importers/decode';
import { isChapterHeading } from '../src/lib/importers/chapters';

function fileOf(name: string, path = `tests/fixtures/${name}`) {
  const buf = readFileSync(path);
  return { name, size: buf.length, arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) };
}

const EXPECTED_TITLES = ['第一章 入门', '第二章 修炼', '第三章 下山'];

describe('importers', () => {
  it('reads UTF-8 TXT with Chinese chapter headings in order', async () => {
    const b = await importFile(fileOf('story-utf8.txt'));
    expect(b.chapters.map((c) => c.title)).toEqual(EXPECTED_TITLES);
    expect(b.chapters[1].paragraphs).toEqual(['他每天都在洞府里修炼。', '一个月后，他终于突破了。', '师兄笑着说：“恭喜你！”']);
  });

  it('recognizes a UTF-16 LE BOM', async () => {
    const b = await importFile(fileOf('story-utf16le.txt'));
    expect(b.chapters.map((c) => c.title)).toEqual(EXPECTED_TITLES);
  });

  it('decodes UTF-16 BE with BOM and UTF-8 with BOM', () => {
    const text = '第一章 测试\n他在修炼。';
    const be = Buffer.from(text, 'utf16le').swap16();
    expect(decodeText(new Uint8Array([0xfe, 0xff, ...be])).text).toBe(text);
    expect(decodeText(new Uint8Array([0xef, 0xbb, 0xbf, ...Buffer.from(text)])).text).toBe(text);
  });

  it('reads EPUB chapters in spine order, not manifest order', async () => {
    const b = await importFile(fileOf('story.epub'));
    expect(b.title).toBe('测试小说 EPUB');
    expect(b.chapters.map((c) => c.title)).toEqual(EXPECTED_TITLES);
    expect(b.chapters[0].paragraphs[1]).toBe('他看见长老站在台阶上，手里拿着一块灵石。');
  });

  it('reads DOCX headings as chapters', async () => {
    const b = await importFile(fileOf('story.docx'));
    expect(b.chapters.map((c) => c.title)).toEqual(EXPECTED_TITLES);
    expect(b.chapters[2].paragraphs).toEqual(['天还没亮，他就离开了山门。', '山下的小镇很热闹。']);
  });

  it('keeps a single long chapter as one chapter with all paragraphs', async () => {
    const b = await importFile(fileOf('long-single-chapter.txt'));
    expect(b.chapters).toHaveLength(1);
    expect(b.chapters[0].paragraphs).toHaveLength(220);
    expect(b.chapters[0].paragraphs[0]).toContain('𠀾');
  });

  it('explains unreadable files in Vietnamese with a recovery option', async () => {
    await expect(importFile(fileOf('invalid.txt'))).rejects.toBeInstanceOf(ImportError);
    try {
      await importFile({ name: 'x.pdf', size: 10, arrayBuffer: async () => new ArrayBuffer(10) });
    } catch (e) {
      expect((e as ImportError).messageVi).toMatch(/PDF/);
      expect((e as ImportError).recoveryVi).toMatch(/Dán văn bản/);
    }
    await expect(importFile({ name: 'broken.epub', size: 4, arrayBuffer: async () => new Uint8Array([1, 2, 3, 4]).buffer })).rejects.toBeInstanceOf(ImportError);
  });

  it('imports pasted text', () => {
    const b = importPasted('第一章 开始\n他在修炼。\n第二章 结束\n他走了。', 'Thử');
    expect(b.chapters.map((c) => c.title)).toEqual(['第一章 开始', '第二章 结束']);
    expect(() => importPasted('hello world', '')).toThrow(ImportError);
  });

  it('detects chapter headings conservatively', () => {
    expect(isChapterHeading('第十二章 剑意')).toBe(true);
    expect(isChapterHeading('第3回')).toBe(true);
    expect(isChapterHeading('第一次见面，他就笑了。')).toBe(false);
    expect(isChapterHeading('第三回合，他终于赢了。')).toBe(false);
  });
});
