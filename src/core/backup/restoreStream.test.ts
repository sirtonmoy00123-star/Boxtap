import { describe, it, expect } from 'vitest';
import { CHUNK, createKeyMaterial, encryptFile, newRecoveryCode, WrongCodeError, BadFileError, type KdfParams } from './crypto';
import { MAX_ENTRY, pack, unpackStream, type Entry } from './pack';
import { streamRestore } from './restoreStream';

const FAST: KdfParams = { alg: 'argon2id', m: 1024, t: 1, p: 1, salt: '' };
const META = { app_version: '0.1.0', schema_version: 1 };
const photo = (i: number, size = 300_000) => Uint8Array.from({ length: size }, (_, k) => (k * 13 + i * 7) & 255);

async function backup(code: string, entries: Entry[]): Promise<Blob> {
  const km = await createKeyMaterial(code, FAST);
  const parts: Uint8Array[] = [];
  for await (const c of encryptFile('BTBAK2', META, km, pack(entries))) parts.push(new Uint8Array(c));
  return new Blob(parts as Uint8Array<ArrayBuffer>[]);
}

describe('streaming restore (Removalist Phase 7)', () => {
  it('a backup with 40 photos (12 MB) is read 1 MB at a time and photos are handed over one by one, before the file is read to the end', async () => {
    const code = newRecoveryCode();
    const photos = Array.from({ length: 40 }, (_, i) => ({ name: `p/${i}.webp`, data: photo(i) }));
    const file = await backup(code, [{ name: 'db.sqlite', data: new Uint8Array([1, 2, 3]) }, ...photos, { name: 'manifest.json', data: new Uint8Array([123, 125]) }]);
    expect(file.size).toBeGreaterThan(12_000_000);

    let read = 0;
    let biggestRead = 0;
    let busy = 0;
    let maxBusy = 0;
    const order: string[] = [];
    const readWhenSeen: number[] = [];
    const r = await streamRestore(file, code, 1, {
      onRead: (n) => { read += n; biggestRead = Math.max(biggestRead, n); },
      onDatabase: async (b) => { order.push('db'); expect(b).toEqual(new Uint8Array([1, 2, 3])); },
      onPhoto: async (name, b) => {
        busy++;
        maxBusy = Math.max(maxBusy, busy);
        readWhenSeen.push(read);
        expect(b).toEqual(photos[Number(/\d+/.exec(name)![0])]!.data);
        await new Promise((res) => setTimeout(res, 0));
        order.push(name);
        busy--;
        return name !== 'p/39.webp'; // the restored database doesn't know this one
      },
    });
    expect(r).toEqual({ photos: 39, skipped: 1 });
    expect(order[0]).toBe('db');
    expect(order.slice(1)).toEqual(photos.map((p) => p.name));
    expect(biggestRead).toBeLessThanOrEqual(CHUNK + 16 + 64 * 1024);
    expect(maxBusy).toBe(1); // never two photos in hand at once
    expect(readWhenSeen[0]!).toBeLessThan(file.size / 4); // the first photo was written long before the end of the file
  });

  it('a wrong code changes nothing: the database handler is never called', async () => {
    const file = await backup(newRecoveryCode(), [{ name: 'db.sqlite', data: new Uint8Array(10) }]);
    let called = false;
    await expect(streamRestore(file, newRecoveryCode(), 1, { onDatabase: async () => { called = true; }, onPhoto: async () => true }))
      .rejects.toBeInstanceOf(WrongCodeError);
    expect(called).toBe(false);
  });

  it('a damaged file fails before the database is handed over when the damage is in the first chunk', async () => {
    const code = newRecoveryCode();
    const file = new Uint8Array(await (await backup(code, [{ name: 'db.sqlite', data: photo(1, 5000) }])).arrayBuffer());
    file[file.length - 20]! ^= 0xff;
    let called = false;
    await expect(streamRestore(new Blob([file]), code, 1, { onDatabase: async () => { called = true; }, onPhoto: async () => true }))
      .rejects.toBeInstanceOf(BadFileError);
    expect(called).toBe(false);
  });

  it('refuses a backup with no database, and photos placed before the database', async () => {
    const code = newRecoveryCode();
    const noDb = await backup(code, [{ name: 'p/1.webp', data: photo(1, 10) }]);
    await expect(streamRestore(noDb, code, 1, { onDatabase: async () => {}, onPhoto: async () => true })).rejects.toThrow(/no database/);
    const early = await backup(code, [{ name: 'p/1.webp', data: photo(1, 10) }, { name: 'db.sqlite', data: new Uint8Array(4) }]);
    let photos = 0;
    expect(await streamRestore(early, code, 1, { onDatabase: async () => {}, onPhoto: async () => { photos++; return true; } })).toEqual({ photos: 0, skipped: 1 });
    expect(photos).toBe(0);
  });

  it('an entry header asking for more than the limit is refused before any room is made for it', async () => {
    expect(MAX_ENTRY).toBe(512 * 1024 * 1024);
    const name = new TextEncoder().encode('db.sqlite');
    const head = new Uint8Array(5 + 2 + name.length + 4);
    head.set(new TextEncoder().encode('BTPK1'));
    const v = new DataView(head.buffer);
    v.setUint16(5, name.length);
    head.set(name, 7);
    v.setUint32(7 + name.length, MAX_ENTRY + 1);
    async function* one() { yield head; }
    await expect(unpackStream(one(), async () => {})).rejects.toThrow(/too large/);
  });
});
