// Licence keys stored on this phone (usability item 15). Contract: API_CONTRACTS.md §1-§2.
// A key is verified (Ed25519, trusted public keys, revoked list) before it is stored, and every stored key is
// verified again when plans are worked out, so a row copied in by hand or from an edited backup unlocks nothing.
import { verifyLicence, type LicencePayload, type Plan, type TrustedKeys } from '../licensing/licence';
import { activePlans, currentWindow, type KeyWindow } from '../licensing/plans';
import { b64urlDecode, fromUtf8 } from '../util/encoding';
import { write, type Ctx } from './core';

export type AddLicenceResult =
  | { ok: true; plan: Plan; endsAt: string; already: boolean }
  | { ok: false; reason: 'malformed' | 'unknown_kid' | 'bad_signature' | 'revoked' | 'no_keys' };

export interface StoredLicence { id: string; plan: Plan; startsAt: string; endsAt: string; months: number }

/** Reads back the payload of a key that was verified when stored. */
function payloadOf(raw: string): LicencePayload | null {
  try { return JSON.parse(fromUtf8(b64urlDecode(raw.split('.')[1] ?? ''))) as LicencePayload; } catch { return null; }
}

export async function addLicence(ctx: Ctx, text: string, keys: TrustedKeys, revoked: readonly string[]): Promise<AddLicenceResult> {
  if (Object.keys(keys.lic).length === 0) return { ok: false, reason: 'no_keys' };
  const r = await verifyLicence(text, keys, revoked);
  if (!r.ok) return r;
  const p = r.payload;
  const already = ctx.db.selectValue('SELECT 1 FROM entitlements WHERE id=?', [p.id]) != null;
  if (!already) {
    write(ctx, () => ctx.db.exec({
      sql: `INSERT INTO entitlements (id,source,plan,starts_at,ends_at,verified_at,raw_signed) VALUES (?, 'licence_key', ?, ?, ?, ?, ?)`,
      bind: [p.id, p.plan, p.starts_at, p.ends_at, ctx.now(), r.raw],
    }));
  }
  const win = currentWindow((await verifiedKeyWindows(ctx, keys, revoked)).filter((k) => k.plan === p.plan), new Date(ctx.now()));
  return { ok: true, plan: p.plan, endsAt: win?.end ?? p.ends_at, already };
}

export function listLicences(ctx: Ctx): StoredLicence[] {
  return ctx.db.selectObjects('SELECT id, plan, starts_at, ends_at, raw_signed FROM entitlements ORDER BY starts_at, id').map((row) => ({
    id: String(row.id), plan: row.plan as Plan, startsAt: String(row.starts_at), endsAt: String(row.ends_at),
    months: payloadOf(String(row.raw_signed))?.months ?? 0,
  }));
}

/** Stored keys that still verify (trusted key, not revoked), as stacking windows. */
export async function verifiedKeyWindows(ctx: Ctx, keys: TrustedKeys, revoked: readonly string[]): Promise<KeyWindow[]> {
  const rows = ctx.db.selectObjects('SELECT raw_signed FROM entitlements ORDER BY starts_at, id');
  const out: KeyWindow[] = [];
  for (const row of rows) {
    const r = await verifyLicence(String(row.raw_signed), keys, revoked);
    if (r.ok) out.push({ id: r.payload.id, plan: r.payload.plan, months: r.payload.months, starts_at: r.payload.starts_at, ends_at: r.payload.ends_at });
  }
  return out;
}

export { activePlans };
