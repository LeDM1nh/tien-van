// EPUB (text-based, no DRM): read chapters in spine order.
import JSZip from 'jszip';
import { blocksToChapters } from './chapters';
import { htmlBlocks } from './html';
import { ImportError, type ImportedBook } from './types';

function parseXml(text: string, type: DOMParserSupportedType = 'application/xml'): Document {
  return new DOMParser().parseFromString(text, type);
}

function resolvePath(base: string, href: string): string {
  const clean = decodeURIComponent(href.split('#')[0]);
  const parts = (base ? base.split('/') : []).concat(clean.split('/'));
  const out: string[] = [];
  for (const p of parts) {
    if (p === '..') out.pop();
    else if (p && p !== '.') out.push(p);
  }
  return out.join('/');
}

const byLocal = (root: Document | Element, name: string) =>
  Array.from(root.getElementsByTagName('*')).filter((e) => e.localName === name);

function parseXhtml(text: string): Document {
  const doc = parseXml(text, 'application/xhtml+xml');
  if (doc.getElementsByTagName('parsererror').length) return parseXml(text, 'text/html');
  return doc;
}

export async function importEpub(data: ArrayBuffer, fileName: string): Promise<ImportedBook> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(data);
  } catch {
    throw new ImportError('File EPUB bị hỏng hoặc không phải EPUB thật.', 'Thử tải lại file từ nguồn gốc, hoặc chuyển sang TXT rồi tải lên.');
  }
  if (zip.file('META-INF/encryption.xml')) {
    const enc = await zip.file('META-INF/encryption.xml')!.async('string');
    if (/EncryptedData/.test(enc) && !/obfuscation|font/i.test(enc)) {
      throw new ImportError(
        'EPUB này được bảo vệ bằng DRM nên không đọc được nội dung.',
        'Chỉ có thể dùng EPUB không có DRM. Nếu bạn có bản TXT hoặc DOCX của truyện, hãy tải bản đó lên.',
      );
    }
  }
  const container = zip.file('META-INF/container.xml');
  if (!container) throw new ImportError('EPUB thiếu file META-INF/container.xml.', 'File có thể bị hỏng. Hãy thử bản EPUB khác hoặc bản TXT.');
  const cdoc = parseXml(await container.async('string'));
  const opfPath = byLocal(cdoc, 'rootfile')[0]?.getAttribute('full-path');
  const opfFile = opfPath ? zip.file(opfPath) : null;
  if (!opfPath || !opfFile) throw new ImportError('Không tìm thấy mục lục (OPF) trong EPUB.', 'Hãy thử chuyển EPUB sang TXT bằng Calibre rồi tải lên.');
  const opfDir = opfPath.includes('/') ? opfPath.slice(0, opfPath.lastIndexOf('/')) : '';
  const opf = parseXml(await opfFile.async('string'));

  const title = byLocal(opf, 'title')[0]?.textContent?.trim() || fileName.replace(/\.epub$/i, '');
  const manifest = new Map<string, { href: string; type: string; props: string }>();
  for (const item of byLocal(opf, 'item')) {
    manifest.set(item.getAttribute('id') ?? '', {
      href: resolvePath(opfDir, item.getAttribute('href') ?? ''),
      type: item.getAttribute('media-type') ?? '',
      props: item.getAttribute('properties') ?? '',
    });
  }

  // Titles from the table of contents (EPUB 3 nav or EPUB 2 NCX), keyed by file path.
  const tocTitles = new Map<string, string>();
  const nav = [...manifest.values()].find((m) => m.props.split(/\s+/).includes('nav'));
  if (nav && zip.file(nav.href)) {
    const navDoc = parseXhtml(await zip.file(nav.href)!.async('string'));
    const navDir = nav.href.includes('/') ? nav.href.slice(0, nav.href.lastIndexOf('/')) : '';
    for (const a of byLocal(navDoc, 'a')) {
      const href = a.getAttribute('href');
      const label = a.textContent?.trim();
      if (href && label) {
        const key = resolvePath(navDir, href);
        if (!tocTitles.has(key)) tocTitles.set(key, label);
      }
    }
  }
  const ncxId = byLocal(opf, 'spine')[0]?.getAttribute('toc');
  const ncx = ncxId ? manifest.get(ncxId) : [...manifest.values()].find((m) => m.type === 'application/x-dtbncx+xml');
  if (ncx && zip.file(ncx.href)) {
    const ncxDoc = parseXml(await zip.file(ncx.href)!.async('string'));
    const ncxDir = ncx.href.includes('/') ? ncx.href.slice(0, ncx.href.lastIndexOf('/')) : '';
    for (const np of byLocal(ncxDoc, 'navPoint')) {
      const label = byLocal(np, 'text')[0]?.textContent?.trim();
      const src = byLocal(np, 'content')[0]?.getAttribute('src');
      if (label && src) {
        const key = resolvePath(ncxDir, src);
        if (!tocTitles.has(key)) tocTitles.set(key, label);
      }
    }
  }

  const spine = byLocal(opf, 'itemref')
    .map((r) => manifest.get(r.getAttribute('idref') ?? ''))
    .filter((m): m is { href: string; type: string; props: string } => !!m && /html|xml/.test(m.type) && !m.props.includes('nav'));
  if (!spine.length) throw new ImportError('EPUB không có chương nào trong spine.', 'Hãy thử chuyển EPUB sang TXT rồi tải lên.');

  const chapters: ImportedBook['chapters'] = [];
  for (const item of spine) {
    const f = zip.file(item.href);
    if (!f) continue;
    const doc = parseXhtml(await f.async('string'));
    const body = doc.getElementsByTagName('body')[0] ?? doc.documentElement;
    const fallback = tocTitles.get(item.href) ?? `Chương ${chapters.length + 1}`;
    for (const ch of blocksToChapters(htmlBlocks(body), fallback)) {
      if (ch.paragraphs.length) chapters.push(ch);
    }
  }
  if (!chapters.length) {
    throw new ImportError('EPUB không có văn bản đọc được (có thể chỉ chứa ảnh).', 'Tiên Văn chỉ đọc EPUB dạng chữ. Hãy dùng bản TXT/DOCX hoặc dán văn bản.');
  }
  return { title, chapters, source: 'epub' };
}
