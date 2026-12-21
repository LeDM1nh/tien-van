// Generates the sample chapter text file and small upload fixtures (TXT, UTF-16 TXT, EPUB, DOCX).
// Run: npm run fixtures
import JSZip from 'jszip';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { SAMPLE_CHAPTER_TITLE, SAMPLE_PARAGRAPHS } from '../src/sample/sample';

const root = path.resolve(import.meta.dirname, '..');
const out = path.join(root, 'tests', 'fixtures');
mkdirSync(out, { recursive: true });
mkdirSync(path.join(root, 'sample'), { recursive: true });

// 1. The built-in sample chapter as plain UTF-8 text.
const sampleTxt = [SAMPLE_CHAPTER_TITLE, ...SAMPLE_PARAGRAPHS.map((p) => p.text)].join('\n') + '\n';
writeFileSync(path.join(root, 'sample', 'sample-chapter.txt'), sampleTxt, 'utf8');

// Synthetic test story (original text) with three chapters.
const chapters = [
  { title: '第一章 入门', paras: ['清晨，少年走进了宗门。', '他看见长老站在台阶上，手里拿着一块灵石。'] },
  { title: '第二章 修炼', paras: ['他每天都在洞府里修炼。', '一个月后，他终于突破了。', '师兄笑着说：“恭喜你！”'] },
  { title: '第三章 下山', paras: ['天还没亮，他就离开了山门。', '山下的小镇很热闹。'] },
];
const txt = chapters.map((c) => [c.title, ...c.paras.map((p) => '\u3000\u3000' + p)].join('\r\n')).join('\r\n\r\n');
writeFileSync(path.join(out, 'story-utf8.txt'), txt, 'utf8');

// UTF-16 LE with BOM.
const le = Buffer.from(txt, 'utf16le');
writeFileSync(path.join(out, 'story-utf16le.txt'), Buffer.concat([Buffer.from([0xff, 0xfe]), le]));

// A single long chapter (no headings) to exercise paging. Includes a supplementary-plane character.
const long = Array.from({ length: 220 }, (_, i) => `第${i + 1}段：他在山洞里修炼，灵气缓缓流入丹田。𠀾字也要正确显示。`).join('\n');
writeFileSync(path.join(out, 'long-single-chapter.txt'), long, 'utf8');

// Not Chinese at all (should be rejected with a Vietnamese explanation).
writeFileSync(path.join(out, 'invalid.txt'), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0xff, 0xfe, 0xfd, 0x00, 0x81, 0x00, 0x00]));

// 2. EPUB: the manifest lists chapters out of order; the spine defines reading order.
async function epub() {
  const zip = new JSZip();
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });
  zip.file(
    'META-INF/container.xml',
    `<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`,
  );
  const items = chapters.map((_, i) => `<item id="c${i + 1}" href="text/ch${i + 1}.xhtml" media-type="application/xhtml+xml"/>`).reverse();
  zip.file(
    'OEBPS/content.opf',
    `<?xml version="1.0" encoding="utf-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">tien-van-test</dc:identifier><dc:title>测试小说 EPUB</dc:title><dc:language>zh</dc:language></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>${items.join('')}</manifest><spine><itemref idref="c1"/><itemref idref="c2"/><itemref idref="c3"/></spine></package>`,
  );
  zip.file(
    'OEBPS/nav.xhtml',
    `<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>目录</title></head><body><nav epub:type="toc"><ol>${chapters
      .map((c, i) => `<li><a href="text/ch${i + 1}.xhtml">${c.title}</a></li>`)
      .join('')}</ol></nav></body></html>`,
  );
  chapters.forEach((c, i) => {
    zip.file(
      `OEBPS/text/ch${i + 1}.xhtml`,
      `<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>${c.title}</title></head><body><h2>${c.title}</h2>${c.paras
        .map((p) => `<p>${p}</p>`)
        .join('')}</body></html>`,
    );
  });
  writeFileSync(path.join(out, 'story.epub'), await zip.generateAsync({ type: 'nodebuffer', mimeType: 'application/epub+zip' }));
}

// 3. DOCX with Heading 1 chapter titles.
async function docx() {
  const zip = new JSZip();
  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>`,
  );
  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
  );
  zip.file(
    'word/_rels/document.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
  );
  zip.file(
    'word/styles.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/></w:style></w:styles>`,
  );
  const para = (t: string, heading = false) =>
    `<w:p>${heading ? '<w:pPr><w:pStyle w:val="Heading1"/></w:pPr>' : ''}<w:r><w:t xml:space="preserve">${t}</w:t></w:r></w:p>`;
  const body = chapters.map((c) => para(c.title, true) + c.paras.map((p) => para(p)).join('')).join('');
  zip.file(
    'word/document.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}</w:body></w:document>`,
  );
  writeFileSync(path.join(out, 'story.docx'), await zip.generateAsync({ type: 'nodebuffer' }));
}

await epub();
await docx();
console.log('Fixtures written to tests/fixtures and sample/sample-chapter.txt');
