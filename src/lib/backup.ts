// Backup and restore of everything kept in the browser. Tiên Văn stores books, the notebook and
// review schedules only in IndexedDB, which the browser may clear (private mode, "clear site data",
// a new phone). A JSON file the learner keeps lets them move devices without losing progress.
import { db } from './db';

const STORES = ['books', 'chapters', 'vocab', 'glossary', 'lookups', 'refinements', 'meta'] as const;
type StoreName = (typeof STORES)[number];

export const BACKUP_FORMAT = 'tien-van-backup';

export interface Backup {
  format: typeof BACKUP_FORMAT;
  version: 1;
  exportedAt: string;
  stores: Record<StoreName, unknown[]>;
}

export async function exportBackup(): Promise<Backup> {
  const d = await db();
  const stores = {} as Record<StoreName, unknown[]>;
  for (const s of STORES) stores[s] = await d.getAll(s);
  return { format: BACKUP_FORMAT, version: 1, exportedAt: new Date().toISOString(), stores };
}

export interface RestoreSummary {
  books: number;
  vocab: number;
  glossary: number;
}

/** Merge a backup into the local data. Records with the same key are replaced by the backup's copy. */
export async function importBackup(text: string): Promise<RestoreSummary> {
  let data: Backup;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Tệp không phải JSON hợp lệ.');
  }
  if (!data || data.format !== BACKUP_FORMAT || data.version !== 1 || typeof data.stores !== 'object') {
    throw new Error('Đây không phải tệp sao lưu của Tiên Văn.');
  }
  for (const s of STORES) {
    const rows = data.stores[s] ?? [];
    if (!Array.isArray(rows) || rows.some((r) => !r || typeof r !== 'object')) throw new Error(`Phần “${s}” trong tệp sao lưu bị hỏng.`);
  }
  const d = await db();
  const tx = d.transaction([...STORES], 'readwrite');
  for (const s of STORES) {
    const store = tx.objectStore(s);
    for (const row of data.stores[s] ?? []) {
      if (s === 'meta' && (row as { key?: string }).key === 'knownWords') {
        // Known words are merged, not replaced, so restoring never forgets words marked on this device.
        const prev = (((await (store as unknown as { get: (k: string) => Promise<unknown> }).get('knownWords')) as { value?: unknown } | undefined)?.value as string[] | undefined) ?? [];
        const next = (row as { value?: unknown }).value;
        await (store as unknown as { put: (v: unknown) => Promise<unknown> }).put({ key: 'knownWords', value: [...new Set([...prev, ...(Array.isArray(next) ? next.filter((w) => typeof w === 'string') : [])])] });
        continue;
      }
      await (store as unknown as { put: (v: unknown) => Promise<unknown> }).put(row);
    }
  }
  await tx.done;
  return { books: data.stores.books?.length ?? 0, vocab: data.stores.vocab?.length ?? 0, glossary: data.stores.glossary?.length ?? 0 };
}
