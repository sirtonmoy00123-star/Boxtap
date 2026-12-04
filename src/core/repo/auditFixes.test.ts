// Regression tests for the bug audit of 2026-12-04. Each test names the finding it covers.
import { describe, it, expect, beforeEach } from 'vitest';
import { openTestDb, type TestDb } from '../db/testDb';
import type { SqlDb } from '../db/migrate';
import * as R from './index';
import { createService, BlockedError } from '../service/service';
import { DEFAULT_CONFIG } from '../licensing/can';

let db: TestDb;
let clock: string;
let ctx: R.Ctx;
beforeEach(async () => {
  db = await openTestDb();
  clock = '2026-12-04T00:00:00.000Z';
  ctx = { db: db as unknown as SqlDb, now: () => clock };
});

const photo = (over: Partial<R.PhotoInput> = {}): R.PhotoInput =>
  ({ workspaceId: '', locationId: null, itemId: null, mime: 'image/webp', bytes: 1000, sha256: 'ab'.repeat(32), ...over });

describe('A1: backups keep the photos of binned boxes and items', () => {
  it('allPhotos lists binned photos too, so a backup and its restore keep their files', () => {
    const s = createService(ctx);
    const ws = s.createWorkspace({ type: 'home', name: 'M', country: 'AU', currency: 'AUD', language: 'en' });
    const keep = s.createBox(ws.id, {});
    const binned = s.createBox(ws.id, {});
    const p1 = s.addPhoto(photo({ workspaceId: ws.id, locationId: keep.id }));
    const p2 = s.addPhoto(photo({ workspaceId: ws.id, locationId: binned.id }));
    s.deleteBox(binned.id);
    expect(s.allLivePhotos().map((p) => p.id)).toEqual([p1.id]);
    expect(s.allPhotos().map((p) => p.id).sort()).toEqual([p1.id, p2.id].sort());
  });

  it('after a Drive restore, photos in the Bin are queued for download too (they may be restored)', () => {
    const s = createService(ctx);
    const ws = s.createWorkspace({ type: 'home', name: 'M', country: 'AU', currency: 'AUD', language: 'en' });
    const box = s.createBox(ws.id, {});
    const p = s.addPhoto(photo({ workspaceId: ws.id, locationId: box.id }));
    s.setPhotoDriveFile(p.id, 'drive-file-1');
    s.deleteBox(box.id);
    R.outboxDone(ctx, p.id);
    expect(s.queuePhotoDownloads()).toBe(1);
    expect(R.outboxDue(ctx, clock).map((o) => [o.photoId, o.op])).toEqual([[p.id, 'download']]);
  });
});

describe('A3: Removalist free job limit cannot be bypassed by archive or re-open', () => {
  const svc = (plans: string[] = []) => createService(ctx, () => ({ config: DEFAULT_CONFIG, plans: new Set(plans as never[]) }));
  const setup = (s: ReturnType<typeof svc>) => s.createRemovalistWorkspace({ language: 'en', country: 'AU', volumeUnit: 'm3', name: 'M', phone: '1' });

  it('un-archiving a job is blocked when 2 jobs are already active (Free)', () => {
    const s = svc();
    const ws = setup(s);
    const a = s.createJob(ws.id, { customerName: 'A' });
    s.archiveJob(a.id, true);
    s.createJob(ws.id, { customerName: 'B' });
    s.createJob(ws.id, { customerName: 'C' });
    expect(() => s.archiveJob(a.id, false)).toThrow(BlockedError);
    expect(R.activeJobCount(ctx, ws.id)).toBe(2);
  });

  it('re-opening a Closed job is blocked when 2 jobs are already active (Free)', () => {
    const s = svc();
    const ws = setup(s);
    const a = s.createJob(ws.id, { customerName: 'A' });
    s.setJobStatus(a.id, 'closed');
    s.createJob(ws.id, { customerName: 'B' });
    s.createJob(ws.id, { customerName: 'C' });
    expect(() => s.setJobStatus(a.id, 'delivered')).toThrow(BlockedError);
    expect(R.getJob(ctx, a.id)!.status).toBe('closed');
  });

  it('still allowed: un-archiving a Closed job (stays inactive), status changes of active jobs, and Pro', () => {
    const s = svc();
    const ws = setup(s);
    const a = s.createJob(ws.id, { customerName: 'A' });
    s.setJobStatus(a.id, 'closed');
    s.archiveJob(a.id, true);
    const b = s.createJob(ws.id, { customerName: 'B' });
    s.createJob(ws.id, { customerName: 'C' });
    s.archiveJob(a.id, false); // closed: does not count
    s.setJobStatus(b.id, 'loaded');
    s.setJobStatus(b.id, 'packing');
    const p = svc(['removalist_pro']);
    s.setJobStatus(b.id, 'closed');
    s.setJobStatus(b.id, 'closed'); // closed -> closed is not a re-open
    p.setJobStatus(b.id, 'delivered');
    p.setJobStatus(a.id, 'booked');
    expect(R.activeJobCount(ctx, ws.id)).toBe(3);
  });
});

describe('A4: undo cannot leave less stock than is booked', () => {
  it('undoing a restock whose stock is now booked is refused', () => {
    const ws = R.createWorkspace(ctx, { type: 'seller', name: 'Shop', country: 'BD', currency: 'BDT', language: 'bn' });
    const box = R.createBox(ctx, ws.id, {});
    const item = R.addItem(ctx, { workspaceId: ws.id, locationId: box.id, name: 'Ring' });
    const restock = R.recordStock(ctx, item.id, 'restock', 5);
    R.recordStock(ctx, item.id, 'booked', 4);
    expect(() => R.undoStock(ctx, restock.id)).toThrow(/booked/);
    const it = R.getItem(ctx, item.id)!;
    expect([it.onHand, it.reserved]).toEqual([5, 4]);
  });

  it('undoing a restock is still fine when enough unbooked stock stays', () => {
    const ws = R.createWorkspace(ctx, { type: 'seller', name: 'Shop', country: 'BD', currency: 'BDT', language: 'bn' });
    const box = R.createBox(ctx, ws.id, {});
    const item = R.addItem(ctx, { workspaceId: ws.id, locationId: box.id, name: 'Ring' });
    R.recordStock(ctx, item.id, 'restock', 5);
    const second = R.recordStock(ctx, item.id, 'restock', 3);
    R.recordStock(ctx, item.id, 'booked', 5);
    R.undoStock(ctx, second.id);
    const it = R.getItem(ctx, item.id)!;
    expect([it.onHand, it.reserved]).toEqual([5, 5]);
  });
});

describe('A5: crew mode cannot archive (hide) jobs', () => {
  it('archiveJob is refused in crew mode', async () => {
    const s = createService(ctx);
    const ws = s.createRemovalistWorkspace({ language: 'en', country: 'AU', volumeUnit: 'm3', name: 'M', phone: '1' });
    const a = s.createJob(ws.id, { customerName: 'A' });
    const b = s.createJob(ws.id, { customerName: 'B' });
    await s.setCrewPin(ws.id, '1234');
    s.enterCrewMode(a.id);
    expect(() => s.archiveJob(b.id, true)).toThrow(/crew_mode/);
  });
});
