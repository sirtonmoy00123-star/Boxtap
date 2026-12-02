// Streaming restore of a .btbak file (Removalist Phase 7, owner answer 6; review finding 13). The file is read
// from its Blob 1 MB at a time (decryptBlob), and each entry is handed over as soon as it is complete
// (unpackStream), so memory stays at about one photo plus one chunk however many photos the backup holds.
// The database comes first in the file; its validation and the safety copy stay in the worker's restore.
import { decryptBlob } from './crypto';
import { unpackStream } from './pack';

export interface RestoreHandlers {
  /** The database copy: validated and swapped in by the caller (worker restore: checks, safety copy). */
  onDatabase: (bytes: Uint8Array) => Promise<void>;
  /** One photo file. Returns false if the restored database doesn't know it (it is skipped). */
  onPhoto: (name: string, bytes: Uint8Array) => Promise<boolean>;
  /** Test hook: bytes read from the file per read. */
  onRead?: (bytes: number) => void;
}

export async function streamRestore(file: Blob, code: string, maxSchema: number, h: RestoreHandlers): Promise<{ photos: number; skipped: number }> {
  let dbDone = false;
  let photos = 0;
  let skipped = 0;
  await unpackStream(decryptBlob(file, code, { maxSchema, onRead: h.onRead }), async (e) => {
    if (e.name === 'db.sqlite') {
      if (dbDone) throw new Error('This backup has two databases in it');
      await h.onDatabase(e.data);
      dbDone = true;
      return;
    }
    if (e.name === 'manifest.json') return;
    // Photos only after the database (the file always has it first); anything before it is ignored.
    if (dbDone && await h.onPhoto(e.name, e.data)) photos++;
    else skipped++;
  });
  if (!dbDone) throw new Error('This backup has no database in it');
  return { photos, skipped };
}
