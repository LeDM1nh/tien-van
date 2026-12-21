// DOCX via mammoth: headings (Heading 1/2/...) start chapters; otherwise Chinese chapter lines do.
import mammoth from 'mammoth';
import { blocksToChapters } from './chapters';
import { htmlBlocks } from './html';
import { ImportError, type ImportedBook } from './types';

export async function importDocx(data: ArrayBuffer, fileName: string): Promise<ImportedBook> {
  const title = fileName.replace(/\.docx$/i, '');
  let html: string;
  try {
    // Browsers take an ArrayBuffer; the Node build (used by tests) takes a Buffer.
    const NodeBuffer = (globalThis as { Buffer?: { from(d: ArrayBuffer): unknown } }).Buffer;
    const input = (NodeBuffer ? { buffer: NodeBuffer.from(data) } : { arrayBuffer: data }) as { arrayBuffer: ArrayBuffer };
    const result = await mammoth.convertToHtml(input);
    html = result.value;
  } catch {
    throw new ImportError(
      'Không mở được file DOCX (file hỏng, có mật khẩu hoặc là định dạng .doc cũ).',
      'Mở file trong Word/LibreOffice, chọn Lưu thành… “Word Document (.docx)” hoặc “Plain Text (.txt, UTF-8)”, rồi tải lên lại.',
    );
  }
  const doc = new DOMParser().parseFromString(`<!doctype html><html><body>${html}</body></html>`, 'text/html');
  const chapters = blocksToChapters(htmlBlocks(doc.body), title).filter((c) => c.paragraphs.length);
  if (!chapters.length) throw new ImportError('File DOCX không có đoạn văn bản nào.', 'Kiểm tra lại file, hoặc dán văn bản trực tiếp.');
  return { title, chapters, source: 'docx' };
}
