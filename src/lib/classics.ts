// The classic-novel library: each novel is a static gzipped JSON file that is downloaded only when
// the reader opens it, then stored in IndexedDB like any other book.
import { CLASSICS, LIBRARY, type ClassicMeta } from '../../shared/classics';
import { saveBook, type BookMeta } from './db';
import { fetchGzipText } from './gz';

export { CLASSICS, LIBRARY, type ClassicMeta };

export const classicBookId = (id: string) => `classic-${id}`;

interface ClassicFile extends ClassicMeta {
  chapters: { title: string; paragraphs: string[] }[];
}

export function classicTitle(meta: ClassicMeta): string {
  return `${meta.titleZh} · ${meta.titleVi}`;
}

export async function installClassic(meta: ClassicMeta): Promise<BookMeta> {
  const url = new URL(`data/classics/${meta.id}.json.gz`, document.baseURI).href;
  let data: ClassicFile;
  try {
    data = JSON.parse(await fetchGzipText(url)) as ClassicFile;
  } catch {
    throw new Error('Không tải được truyện. Kiểm tra kết nối rồi thử lại.');
  }
  if (data.id !== meta.id || !Array.isArray(data.chapters) || !data.chapters.length) throw new Error('Dữ liệu truyện bị hỏng.');
  const book: BookMeta = {
    id: classicBookId(meta.id),
    title: classicTitle(meta),
    source: 'classic',
    createdAt: Date.now(),
    chapterTitles: data.chapters.map((c) => c.title),
    chapterSizes: data.chapters.map((c) => c.paragraphs.length),
    progress: null,
    level: meta.level,
  };
  await saveBook(book, data.chapters);
  return book;
}
