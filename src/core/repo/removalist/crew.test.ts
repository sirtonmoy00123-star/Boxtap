import { describe, it, expect, beforeEach } from 'vitest';
import { openTestDb, type TestDb } from '../../db/testDb';
import type { SqlDb } from '../../db/migrate';
import * as R from '../index';
import { createService } from '../../service/service';
import { DEFAULT_CONFIG } from '../../licensing/can';
import { hashPin, isPin, PIN_ITERATIONS, verifyPin } from '../../removalist/pin';

let db: TestDb;
let ctx: R.Ctx;
beforeEach(async () => {
  db = await openTestDb();
  ctx = { db: db as unknown as SqlDb, now: () => '2026-11-27T08:00:00.000Z' };
});

const PNG = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0));
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x0b, 0x08, 0x00, 0x10, 0x00, 0x10, 0x01, 0x01, 0x11, 0x00, 0xff, 0xd9]);
function setup() {
  const ws = R.createRemovalistWorkspace(ctx, { language: 'en', country: 'AU', volumeUnit: 'm3', name: 'Fast Movers', phone: '0400 111 222' });
  const job = R.createJob(ctx, ws.id, { customerName: 'Ayesha Khan' });
  const box = R.addJobBox(ctx, job.id, {});
  return { ws, job, box };
}

describe('crew PIN hashing', () => {
  it('is a salted PBKDF2 hash: same PIN, new salt, new hash; only the right PIN verifies', async () => {
    expect(PIN_ITERATIONS).toBeGreaterThanOrEqual(100_000);
    const a = await hashPin('1234');
    const b = await hashPin('1234');
    expect(a.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(a.salt).toMatch(/^[0-9a-f]{32}$/);
    expect(a.salt).not.toBe(b.salt);
    expect(a.hash).not.toBe(b.hash);
    expect(await hashPin('1234', a.salt)).toEqual(a);
    expect(await verifyPin('1234', a.hash, a.salt)).toBe(true);
    expect(await verifyPin('1235', a.hash, a.salt)).toBe(false);
    expect(await verifyPin('12345', a.hash, a.salt)).toBe(false);
  });
  it('only 4 digits', async () => {
    expect(isPin('0000')).toBe(true);
    for (const bad of ['123', '12345', 'abcd', '১২৩৪', '']) expect(isPin(bad)).toBe(false);
    await expect(hashPin('12a4')).rejects.toThrow(/4 digits/);
  });
  it('never stores the PIN itself', async () => {
    const { ws } = setup();
    await R.setCrewPin(ctx, ws.id, '4321');
    const [row] = db.selectObjects('SELECT crew_pin_hash, crew_pin_salt FROM business_profile');
    expect(JSON.stringify(row)).not.toContain('4321');
    expect(R.hasCrewPin(ctx, ws.id)).toBe(true);
  });
});

describe('crew mode', () => {
  const svc = () => createService(ctx, () => ({ config: DEFAULT_CONFIG, plans: new Set() }));

  it('needs a PIN to turn on, survives a new service (reload), and is a device-local meta row', async () => {
    const { ws, job } = setup();
    const s = svc();
    expect(() => s.enterCrewMode(job.id)).toThrow('pin_needed');
    await s.setCrewPin(ws.id, '1234');
    s.enterCrewMode(job.id);
    expect(svc().crewModeJob()).toBe(job.id);
    expect(db.selectValue(`SELECT value FROM meta WHERE key='crew_mode'`)).toBe(job.id);
  });

  it('blocks deleting, business settings and erasing in the service layer; the crew work still runs', async () => {
    const { ws, job, box } = setup();
    const s = svc();
    const item = s.addItem({ workspaceId: ws.id, locationId: box.id, name: 'Kettle' });
    const truck = s.addTruck(ws.id, { name: 'T1', capacityM3: 20 });
    await s.setCrewPin(ws.id, '1234');
    s.enterCrewMode(job.id);
    const blocked: [string, () => unknown][] = [
      ['binJob', () => s.binJob(job.id)],
      ['deleteBox', () => s.deleteBox(box.id)],
      ['deleteItem', () => s.deleteItem(item.id)],
      ['deletePhoto', () => s.deletePhoto('x')],
      ['deleteTruck', () => s.deleteTruck(truck.id)],
      ['updateBusinessProfile', () => s.updateBusinessProfile(ws.id, { name: 'X', phone: '1' })],
      ['addTruck', () => s.addTruck(ws.id, { name: 'T2', capacityM3: 10 })],
      ['setBufferPct', () => s.setBufferPct(ws.id, 5)],
      ['setBusinessLogo', () => s.setBusinessLogo(ws.id, PNG, 'image/png')],
      ['removeBusinessLogo', () => s.removeBusinessLogo(ws.id)],
      ['setCrewPin', () => s.setCrewPin(ws.id, '0000')],
      ['eraseAll', () => s.eraseAll()],
      ['purgeBin', () => s.purgeBin()],
    ];
    for (const [name, call] of blocked) expect(call, name).toThrow('crew_mode');
    expect(s.getBox(box.id)!.deletedAt).toBeNull();
    expect(s.listWorkspaces()).toHaveLength(1);
    // Allowed: load check, condition, language switch, reading.
    expect(s.recordScan(job.id, 'load', box.labelCode).kind).toBe('counted');
    s.saveCondition({ jobId: job.id, locationId: box.id, stage: 'pickup', tags: ['ok'] });
    s.setWorkspaceLanguage(ws.id, 'bn');
    expect(s.getWorkspace(ws.id)!.language).toBe('bn');
    expect(s.exportJobCsv(job.id)).toContain('J-0001');
  });

  it('leaving needs the PIN: a wrong PIN keeps the blocks, the right one lifts them', async () => {
    const { ws, job, box } = setup();
    const s = svc();
    await s.setCrewPin(ws.id, '2468');
    s.enterCrewMode(job.id);
    expect(await s.exitCrewMode('1111')).toBe(false);
    expect(() => s.deleteBox(box.id)).toThrow('crew_mode');
    expect(await s.exitCrewMode('2468')).toBe(true);
    expect(s.crewModeJob()).toBeNull();
    s.deleteBox(box.id);
    expect(s.getBox(box.id)!.deletedAt).not.toBeNull();
  });

  it('a job that is gone ends crew mode', async () => {
    const { ws, job } = setup();
    await R.setCrewPin(ctx, ws.id, '1234');
    R.enterCrewMode(ctx, job.id);
    db.exec({ sql: 'UPDATE jobs SET deleted_at=? WHERE id=?', bind: ['2026-11-27T09:00:00Z', job.id] });
    expect(R.crewModeJob(ctx)).toBeNull();
  });
});

describe('business logo', () => {
  it('PNG or JPEG up to 200 KB; can be changed and removed; reports get it only with Removalist Pro', () => {
    const { ws } = setup();
    expect(() => R.setBusinessLogo(ctx, ws.id, PNG, 'image/webp')).toThrow(/PNG or JPEG/);
    expect(() => R.setBusinessLogo(ctx, ws.id, PNG, 'image/jpeg')).toThrow(/match/);
    expect(() => R.setBusinessLogo(ctx, ws.id, new Uint8Array(200_001).fill(0xff), 'image/jpeg')).toThrow(/200 KB/);
    R.setBusinessLogo(ctx, ws.id, PNG, 'image/png');
    expect(R.getBusinessProfile(ctx, ws.id)!.hasLogo).toBe(true);
    R.setBusinessLogo(ctx, ws.id, JPEG, 'image/jpeg');
    expect(R.getBusinessLogo(ctx, ws.id)).toEqual({ bytes: JPEG, mime: 'image/jpeg' });
    const free = createService(ctx, () => ({ config: DEFAULT_CONFIG, plans: new Set() }));
    const pro = createService(ctx, () => ({ config: DEFAULT_CONFIG, plans: new Set(['removalist_pro' as const]) }));
    expect(free.reportLogo(ws.id)).toBeNull();
    expect(free.getBusinessLogo(ws.id)).not.toBeNull(); // the settings screen still shows it
    expect(pro.reportLogo(ws.id)!.mime).toBe('image/jpeg');
    R.removeBusinessLogo(ctx, ws.id);
    expect(R.getBusinessProfile(ctx, ws.id)!.hasLogo).toBe(false);
    expect(pro.reportLogo(ws.id)).toBeNull();
  });
});

describe('job CSV', () => {
  it('one row per piece with contents, condition and load/unload; BOM, formulas neutralised; always free', () => {
    const { ws, job, box } = setup();
    R.updateBox(ctx, box.id, { name: '=HYPERLINK("x")' });
    R.addItem(ctx, { workspaceId: ws.id, locationId: box.id, name: 'Kettle' });
    R.addItem(ctx, { workspaceId: ws.id, locationId: box.id, name: 'Plates, blue' });
    const sofa = R.addJobBox(ctx, job.id, { isPiece: true, name: 'সোফা' });
    R.saveCondition(ctx, { jobId: job.id, locationId: box.id, stage: 'pickup', tags: ['scratched', 'pre_existing'], note: 'Corner' });
    R.manualTick(ctx, job.id, 'load', box.id);
    R.finishCheck(ctx, job.id, 'load', { [sofa.id]: { reason: 'other', note: 'At the neighbour' } });
    const csv = createService(ctx, () => ({ config: DEFAULT_CONFIG, plans: new Set() })).exportJobCsv(job.id);
    expect(csv.startsWith('﻿')).toBe(true);
    const lines = csv.slice(1).trim().split('\r\n');
    expect(lines[0]).toBe('job,customer,kind,number,name,room,fragile,open_first,contents,size,pickup_condition,pickup_note,delivery_condition,delivery_note,loaded,unloaded,missing_reason,missing_note');
    expect(lines).toHaveLength(3);
    expect(lines[1]).toBe(`J-0001,Ayesha Khan,box,1,"'=HYPERLINK(""x"")",,no,no,"Kettle; Plates, blue",Standard carton,scratched;pre_existing,Corner,,,by hand,,,`);
    expect(lines[2]).toBe('J-0001,Ayesha Khan,piece,1,সোফা,,no,no,,,,,,,,,other,At the neighbour');
  });
});
