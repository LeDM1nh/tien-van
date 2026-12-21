// Turn raw file bytes into text: UTF-8 (with or without BOM), UTF-16 LE/BE (BOM or heuristic), GB18030.
import { ImportError } from './types';

export function decodeText(bytes: Uint8Array): { text: string; encoding: string } {
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    return { text: new TextDecoder('utf-8').decode(bytes.subarray(3)), encoding: 'utf-8 (BOM)' };
  }
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return { text: new TextDecoder('utf-16le').decode(bytes.subarray(2)), encoding: 'utf-16le' };
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    return { text: new TextDecoder('utf-16be').decode(bytes.subarray(2)), encoding: 'utf-16be' };
  }
  // UTF-16 without BOM: many zero bytes in alternating positions.
  const sample = bytes.subarray(0, Math.min(bytes.length, 4096));
  let evenZeros = 0;
  let oddZeros = 0;
  for (let i = 0; i < sample.length; i++) if (sample[i] === 0) (i % 2 === 0 ? evenZeros++ : oddZeros++);
  const half = sample.length / 2;
  if (half > 8 && oddZeros > half * 0.3 && evenZeros < half * 0.05) {
    return { text: new TextDecoder('utf-16le').decode(bytes), encoding: 'utf-16le' };
  }
  if (half > 8 && evenZeros > half * 0.3 && oddZeros < half * 0.05) {
    return { text: new TextDecoder('utf-16be').decode(bytes), encoding: 'utf-16be' };
  }
  try {
    return { text: new TextDecoder('utf-8', { fatal: true }).decode(bytes), encoding: 'utf-8' };
  } catch {
    // Older Chinese files are often GBK/GB18030.
    try {
      return { text: new TextDecoder('gb18030', { fatal: true }).decode(bytes), encoding: 'gb18030' };
    } catch {
      throw new ImportError(
        'Không đọc được mã hóa ký tự của file này (không phải UTF-8, UTF-16 hay GB18030).',
        'Mở file bằng Notepad (Windows) hoặc TextEdit (Mac), chọn Lưu thành… với mã hóa UTF-8, rồi tải lên lại. Hoặc sao chép nội dung và dùng mục “Dán văn bản”.',
      );
    }
  }
}

/** Basic sanity check: does this text actually contain Chinese? */
export function assertChinese(text: string): void {
  const han = (text.match(/\p{Script=Han}/gu) ?? []).length;
  if (han < 2) {
    throw new ImportError(
      'File không có (hoặc gần như không có) chữ Hán, nên không phải truyện tiếng Trung đọc được.',
      'Kiểm tra lại file đã chọn. Nếu file bị lỗi font hoặc là ảnh scan, hãy sao chép văn bản tiếng Trung và dùng mục “Dán văn bản”.',
    );
  }
  if (text.includes('\uFFFD') && (text.match(/\uFFFD/g) ?? []).length > han * 0.2) {
    throw new ImportError(
      'File có nhiều ký tự bị lỗi mã hóa (ký tự �).',
      'Lưu lại file dưới dạng UTF-8 rồi tải lên lại, hoặc dán văn bản trực tiếp.',
    );
  }
}
