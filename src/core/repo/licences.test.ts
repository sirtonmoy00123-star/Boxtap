// Usability item 15: licence keys are verified, stored, verified again when read, and unlock their plan.
import { describe, it, expect, beforeEach } from 'vitest';
import * as ed from '@noble/ed25519';
import { openTestDb, type TestDb } from '../db/testDb';
import type { SqlDb } from '../db/migrate';
import * as R from './index';
import { b64urlEncode, utf8 } from '../util/encoding';
import type { LicencePayload, TrustedKeys } from '../licensing/licence';

const sk = ed.utils.randomSecretKey();
const pk = await ed.getPublicKeyAsync(sk);
const trusted: TrustedKeys = { lic: { 'lic-test': pk }, cfg: {} };
const none: TrustedKeys = { lic: {}, cfg: {} };

async function makeKey(over: Partial<LicencePayload> = {}, secret = sk): Promise<string> {
  const payload: LicencePayload = {
    v: 1, kid: 'lic-test', id: 'lk_1', plan: 'seller_pro', months: 1,
    starts_at: '2026-12-01', ends_at: '2027-01-01', licensee: 'Test', ref: 'bkash:1', note: null, ...over,
  };
  const p = b64urlEncode(utf8(JSON.stringify(payload)));
  return `BTK1.${p}.${b64urlEncode(await ed.signAsync(utf8(p), secret))}`;
}

let db: TestDb;
let ctx: R.Ctx;
const now = new Date('2026-12-04T00:00:00.000Z');
beforeEach(async () => {
  db = await openTestDb();
  ctx = { db: db as unknown as SqlDb, now: () => now.toISOString() };
});

describe('licence key store', () => {
  it('stores a good key and unlocks its plan', async () => {
    const r = await R.addLicence(ctx, await makeKey(), trusted, []);
    expect(r).toEqual({ ok: true, plan: 'seller_pro', endsAt: '2027-01-01', already: false });
    expect(R.listLicences(ctx)).toHaveLength(1);
    const plans = R.activePlans(await R.verifiedKeyWindows(ctx, trusted, []), now);
    expect([...plans]).toEqual(['seller_pro']);
  });

  it('adding the same key twice keeps one copy', async () => {
    const k = await makeKey();
    await R.addLicence(ctx, k, trusted, []);
    expect(await R.addLicence(ctx, k, trusted, [])).toMatchObject({ ok: true, already: true });
    expect(R.listLicences(ctx)).toHaveLength(1);
  });

  it('a second key stacks from the end of the first', async () => {
    await R.addLicence(ctx, await makeKey(), trusted, []);
    const r = await R.addLicence(ctx, await makeKey({ id: 'lk_2', starts_at: '2026-12-03', ends_at: '2027-01-03' }), trusted, []);
    expect(r).toMatchObject({ ok: true, endsAt: '2027-02-01' });
  });

  it('refuses a bad key and stores nothing', async () => {
    expect(await R.addLicence(ctx, await makeKey({}, ed.utils.randomSecretKey()), trusted, [])).toEqual({ ok: false, reason: 'bad_signature' });
    expect(await R.addLicence(ctx, 'hello', trusted, [])).toEqual({ ok: false, reason: 'malformed' });
    expect(await R.addLicence(ctx, await makeKey(), trusted, ['lk_1'])).toEqual({ ok: false, reason: 'revoked' });
    expect(R.listLicences(ctx)).toHaveLength(0);
  });

  it('says so when this build has no trusted keys yet', async () => {
    expect(await R.addLicence(ctx, await makeKey(), none, [])).toEqual({ ok: false, reason: 'no_keys' });
  });

  it('a row put in by hand (not signed by a trusted key) unlocks nothing', async () => {
    const forged = await makeKey({ id: 'lk_x', plan: 'removalist_pro' }, ed.utils.randomSecretKey());
    db.exec({ sql: `INSERT INTO entitlements (id,source,plan,starts_at,ends_at,verified_at,raw_signed) VALUES ('lk_x','licence_key','removalist_pro','2026-12-01','2027-01-01',?,?)`, bind: [now.toISOString(), forged] });
    expect(R.activePlans(await R.verifiedKeyWindows(ctx, trusted, []), now).size).toBe(0);
  });

  it('a key revoked later stops counting', async () => {
    await R.addLicence(ctx, await makeKey(), trusted, []);
    expect(R.activePlans(await R.verifiedKeyWindows(ctx, trusted, ['lk_1']), now).size).toBe(0);
  });

  it('an expired key stays stored but no longer unlocks the plan', async () => {
    await R.addLicence(ctx, await makeKey(), trusted, []);
    expect(R.activePlans(await R.verifiedKeyWindows(ctx, trusted, []), new Date('2027-01-02T00:00:00Z')).size).toBe(0);
  });
});
