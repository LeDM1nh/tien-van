import { assertChinese, decodeText } from './decode';
import { splitChapters } from './chapters';
import { ImportError, type ImportedBook } from './types';

export { ImportError } from './types';
export type { ImportedBook, ImportedChapter } from './types';

export const MAX_FILE_BYTES = 60 * 1024 * 1024;

function checkBook(book: ImportedBook): ImportedBook {
  assertChinese(book.chapters.map((c) => c.paragraphs.join('\n')).join('\n'));
  return book;
}

export async function importFile(file: { name: string; size: number; arrayBuffer(): Promise<ArrayBuffer> }): Promise<ImportedBook> {
  const name = file.name;
  const ext = name.toLowerCase().split('.').pop() ?? '';
  if (file.size > MAX_FILE_BYTES) {
    throw new ImportError('File quá lớn (trên 60 MB).', 'Hãy tách truyện thành nhiều file nhỏ hơn rồi tải lên từng phần.');
  }
  if (file.size === 0) throw new ImportError('File rỗng.', 'Chọn lại đúng file truyện.');
  const data = await file.arrayBuffer();
  const bytes = new Uint8Array(data);
  const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b;
  if (ext === 'epub') return checkBook(await (await import('./epub')).importEpub(data, name));
  if (ext === 'docx') return checkBook(await (await import('./docx')).importDocx(data, name));
  if (ext === 'txt' || ext === 'text' || ext === 'md') {
    if (isZip) throw new ImportError('File có đuôi .txt nhưng thực chất là file nén.', 'Đổi đúng đuôi file (.epub/.docx) rồi tải lên lại.');
    const { text } = decodeText(bytes);
    return checkBook({ title: name.replace(/\.[^.]+$/, ''), chapters: splitChapters(text, name.replace(/\.[^.]+$/, '')), source: 'txt' });
  }
  if (ext === 'pdf') {
    throw new ImportError(
      'Phiên bản này chưa hỗ trợ PDF.',
      'Mở PDF, chọn toàn bộ văn bản (Ctrl/Cmd + A), sao chép và dùng mục “Dán văn bản”. Hoặc chuyển PDF sang TXT/DOCX trước.',
    );
  }
  if (ext === 'doc') {
    throw new ImportError('Định dạng .doc cũ không được hỗ trợ.', 'Mở trong Word/LibreOffice và lưu lại thành .docx hoặc .txt (UTF-8).');
  }
  throw new ImportError(`Không hỗ trợ loại file “.${ext}”.`, 'Tiên Văn đọc được .txt, .epub và .docx, hoặc văn bản dán trực tiếp.');
}

export function importPasted(text: string, title: string): ImportedBook {
  const name = title.trim() || 'Văn bản dán';
  if (!text.trim()) throw new ImportError('Chưa có văn bản nào.', 'Dán đoạn truyện tiếng Trung vào ô trống rồi bấm Thêm.');
  return checkBook({ title: name, chapters: splitChapters(text, name), source: 'paste' });
}
