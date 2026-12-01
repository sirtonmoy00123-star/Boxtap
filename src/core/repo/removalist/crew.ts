// Crew mode (Phase 6). On this phone only: the flag is a meta row that backups leave out (DEVICE_LOCAL in
// snapshot.ts), so it survives a reload but never travels. The PIN hash lives in business_profile.
import { type Ctx, str } from '../core';
import { hashPin, isPin, verifyPin } from '../../removalist/pin';

const KEY = 'crew_mode';

export class CrewModeError extends Error {
  name = 'CrewModeError';
  constructor() { super('crew_mode'); }
}

/** The job crew mode was turned on for, or null. A job that is gone (binned, restored away) ends crew mode. */
export function crewModeJob(ctx: Ctx): string | null {
  const id = str(ctx.db.selectValue(`SELECT value FROM meta WHERE key=?`, [KEY]));
  if (id == null) return null;
  if (ctx.db.selectValue(`SELECT 1 FROM jobs WHERE id=? AND deleted_at IS NULL`, [id]) == null) {
    ctx.db.exec({ sql: `DELETE FROM meta WHERE key=?`, bind: [KEY] });
    return null;
  }
  return id;
}

/** Throws when crew mode is on: deleting, business settings and erasing are blocked here, not only hidden. */
export function assertNotCrew(ctx: Ctx): void {
  if (crewModeJob(ctx)) throw new CrewModeError();
}

export function hasCrewPin(ctx: Ctx, workspaceId: string): boolean {
  return Number(ctx.db.selectValue(`SELECT crew_pin_hash IS NOT NULL FROM business_profile WHERE workspace_id=?`, [workspaceId])) === 1;
}

export async function setCrewPin(ctx: Ctx, workspaceId: string, pin: string): Promise<void> {
  if (!isPin(pin)) throw new RangeError('the PIN must be 4 digits');
  const { hash, salt } = await hashPin(pin);
  ctx.db.exec({ sql: `UPDATE business_profile SET crew_pin_hash=?, crew_pin_salt=?, updated_at=? WHERE workspace_id=?`, bind: [hash, salt, ctx.now(), workspaceId] });
}

export function enterCrewMode(ctx: Ctx, jobId: string): void {
  const ws = str(ctx.db.selectValue(`SELECT workspace_id FROM jobs WHERE id=? AND deleted_at IS NULL`, [jobId]));
  if (!ws) throw new Error('job not found');
  if (!hasCrewPin(ctx, ws)) throw new Error('pin_needed');
  ctx.db.exec({ sql: `INSERT INTO meta (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value`, bind: [KEY, jobId] });
}

/** Leaves crew mode if the PIN is right. Returns false (and stays in crew mode) if it is wrong. */
export async function exitCrewMode(ctx: Ctx, pin: string): Promise<boolean> {
  const jobId = crewModeJob(ctx);
  if (!jobId) return true;
  const [r] = ctx.db.selectObjects(`SELECT b.crew_pin_hash, b.crew_pin_salt FROM jobs j JOIN business_profile b ON b.workspace_id = j.workspace_id WHERE j.id=?`, [jobId]);
  const ok = r?.crew_pin_hash == null || await verifyPin(pin, String(r.crew_pin_hash), String(r.crew_pin_salt));
  if (ok) ctx.db.exec({ sql: `DELETE FROM meta WHERE key=?`, bind: [KEY] });
  return ok;
}
