import { describe, it, expect, beforeEach, vi } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { openTestDb } from '../db/testDb';
import type { SqlDb } from '../db/migrate';
import * as R from '../repo';
import { formatDate, translate } from '../../i18n/i18n';
import { buildJobReport, embedImage, needsSmallerPhotos, PDF_SHARE_LIMIT, reportBlocks, reportFileName, sniffImage, type ReportText } from './jobReports';
import { pdfImageCount, pdfPagesText } from './pdfText';

let ctx: R.Ctx;
let clock = '2026-11-27T08:00:00.000Z';
beforeEach(async () => {
  const db = await openTestDb();
  clock = '2026-11-27T08:00:00.000Z';
  ctx = { db: db as unknown as SqlDb, now: () => clock };
});

const tx: ReportText = { t: (k, v) => translate('en', k, v), lang: 'en', date: (iso, withTime) => formatDate('en', iso, withTime) };
// A real 1×1 PNG and the smallest JPEG header pdf-lib accepts (it embeds JPEG bytes as they are).
const PNG = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0));
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x0b, 0x08, 0x00, 0x10, 0x00, 0x10, 0x01, 0x01, 0x11, 0x00, 0xff, 0xd9]);
const WEBP = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x10, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20, 0, 0]);
const sha = (c: string) => c.repeat(64).slice(0, 64);

/** A job with boxes, a furniture piece, contents, pickup (signed), load/unload with a hand tick, a wrong-job scan
 * and a missing piece, delivery (customer refused) with a change, and volume. */
function scenario() {
  const ws = R.createRemovalistWorkspace(ctx, { language: 'en', country: 'AU', volumeUnit: 'm3', name: 'Fast Movers', phone: '0400 111 222', abnOrLicence: 'ABN 12 345', trucks: [{ name: 'Truck 1', capacityM3: 10 }] });
  const job = R.createJob(ctx, ws.id, { customerName: 'Ayesha Khan', crewLeader: 'Sam Lee' });
  const b1 = R.addJobBox(ctx, job.id, { name: 'Kitchen stuff', isFragile: true });
  const b2 = R.addJobBox(ctx, job.id, {});
  const sofa = R.addJobBox(ctx, job.id, { isPiece: true, name: 'Sofa' });
  R.addItem(ctx, { workspaceId: ws.id, locationId: b1.id, name: 'Kettle' });
  R.addItem(ctx, { workspaceId: ws.id, locationId: b1.id, name: 'Plates' });
  const other = R.createJob(ctx, ws.id, { customerName: 'Tom Brown' });
  const otherBox = R.addJobBox(ctx, other.id, {});

  R.saveCondition(ctx, { jobId: job.id, locationId: b1.id, stage: 'pickup', tags: ['ok'] });
  R.saveCondition(ctx, { jobId: job.id, locationId: b2.id, stage: 'pickup', tags: ['scratched', 'pre_existing'], note: 'Corner scuff' });
  R.saveCondition(ctx, { jobId: job.id, locationId: sofa.id, stage: 'pickup', tags: ['ok'] });
  R.addConditionPhoto(ctx, { jobId: job.id, locationId: b1.id, stage: 'pickup', capturedAt: clock, source: 'library', photo: { mime: 'image/webp', bytes: 900, sha256: sha('a') } });
  R.addConditionPhoto(ctx, { jobId: job.id, locationId: b1.id, stage: 'pickup', capturedAt: '2026-11-20T08:00:00.000Z', source: 'camera', photo: { mime: 'image/webp', bytes: 900, sha256: sha('b') } });
  R.addConditionPhoto(ctx, { jobId: job.id, locationId: b1.id, stage: 'pickup', capturedAt: clock, source: 'camera', photo: { mime: 'image/jpeg', bytes: 900, sha256: sha('c') } });
  R.signStage(ctx, { jobId: job.id, stage: 'pickup', customer: { name: 'Ayesha Khan', signedAt: clock, png: PNG }, crew: { name: 'Sam Lee', signedAt: clock, png: PNG } });
  R.addAmendment(ctx, { jobId: job.id, locationId: b2.id, stage: 'pickup', note: 'Scuff on both corners' });

  clock = '2026-11-27T09:00:00.000Z';
  R.recordScan(ctx, job.id, 'load', b1.labelCode);
  R.manualTick(ctx, job.id, 'load', b2.id);
  R.recordScan(ctx, job.id, 'load', otherBox.labelCode);
  R.finishCheck(ctx, job.id, 'load', { [sofa.id]: { reason: 'not_found' } });
  clock = '2026-11-27T12:00:00.000Z';
  R.recordScan(ctx, job.id, 'unload', b1.labelCode);
  R.manualTick(ctx, job.id, 'unload', b2.id);
  R.finishCheck(ctx, job.id, 'unload', {});
  R.saveCondition(ctx, { jobId: job.id, locationId: b1.id, stage: 'delivery', tags: ['dented'] });
  R.saveCondition(ctx, { jobId: job.id, locationId: b2.id, stage: 'delivery', tags: ['scratched', 'pre_existing'] });
  R.signStage(ctx, { jobId: job.id, stage: 'delivery', customer: null, crew: { name: 'Sam Lee', signedAt: clock, png: PNG } });
  return { ws, job, b1, b2, sofa };
}

const texts = (m: ReturnType<typeof reportBlocks>) => m.blocks.map((b) => ('text' in b ? b.text : b.k === 'photos' ? b.photos.flatMap((p) => p.caption).join(' | ') : b.k === 'signature' ? `${b.label}: ${b.refused ?? b.name}` : '')).filter(Boolean);
const allText = async (pdf: Uint8Array) => (await pdfPagesText(pdf)).flat().join('\n');

describe('job report contents', () => {
  it('box list: pieces with rooms, handling and contents, and the counts', () => {
    const { job } = scenario();
    const m = reportBlocks('boxList', R.jobReportData(ctx, job.id), tx);
    expect(m.title).toBe('Box list');
    expect(texts(m)).toEqual(['2 boxes · 1 furniture pieces', 'Box 1 · Kitchen stuff', 'FRAGILE', '- Kettle', '- Plates', 'Box 2', 'No contents listed', 'Piece 1 · Sofa', 'No contents listed']);
    expect(m.disclaimer).toBeNull();
  });

  it('pickup: tags, notes, photos two per row with the imported and clock flags, amendments, signatures, hash and disclaimer', () => {
    const { job } = scenario();
    const d = R.jobReportData(ctx, job.id);
    const m = reportBlocks('pickup', d, tx);
    const t = texts(m);
    expect(m.title).toBe('Condition report · Pickup');
    expect(t).toContain('3 pieces · 1 with existing damage');
    expect(t).toContain('Scratched, Already damaged before move');
    expect(t).toContain('Corner scuff');
    expect(t.find((x) => x.startsWith('Amendment after sign-off: Scuff on both corners'))).toBeTruthy();
    const photos = m.blocks.find((b) => b.k === 'photos');
    expect(photos && photos.k === 'photos' && photos.photos).toHaveLength(3);
    expect(t.join('\n')).toContain('Imported photo — time not verified');
    expect(t.join('\n')).toContain('Phone clock may have been wrong');
    expect(t).toContain('Customer: Ayesha Khan');
    expect(t).toContain('Crew leader: Sam Lee');
    const hash = d.stages.pickup.summary.locked!.reportHash;
    expect(t).toContain(`Report hash: ${hash.slice(0, 12)}...${hash.slice(-4)}`);
    expect(t).toContain(`Full report hash (SHA-256): ${hash}`);
    expect(m.disclaimer).toBe("This record was made on the removalist's phone to document the condition of goods. It is not legal advice.");
    expect(t.join(' ')).not.toMatch(/legally binding|court-approved/i);
  });

  it('delivery: "Changes since pickup" comes first, with the changed piece and the missing one; refusal shown', () => {
    const { job } = scenario();
    const m = reportBlocks('delivery', R.jobReportData(ctx, job.id), tx);
    expect(m.blocks[0]).toEqual({ k: 'h2', text: 'Changes since pickup' });
    const t = texts(m);
    expect(t[1]).toBe('Box 1: OK at pickup → Dented at delivery');
    expect(t).toContain('Piece 1: not recorded at delivery');
    expect(t).toContain('Customer: Customer refused to sign');
  });

  it('load / unload: counts, missing with reasons, hand ticks and wrong-job scans with times', () => {
    const { job } = scenario();
    const t = texts(reportBlocks('loadUnload', R.jobReportData(ctx, job.id), tx));
    expect(t).toContain('2 of 3 loaded');
    expect(t).toContain('2 of 2 unloaded');
    expect(t).toContain('Piece 1 · Sofa: Not found');
    expect(t.filter((x) => x.startsWith('Box 2 · ticked by hand · '))).toHaveLength(2);
    expect(t.find((x) => x.startsWith('Box 1 of J-0002 · '))).toBeTruthy();
  });

  it('volume: items, quantities, total in the unit, buffer and truck; never a price', () => {
    const { job, ws } = scenario();
    R.addVolumeLine(ctx, job.id, { name: 'Piano', m3Each: 1.5, quantity: 2 });
    let t = texts(reportBlocks('volume', R.jobReportData(ctx, job.id), tx));
    expect(t).toContain('Standard carton × 2 — 0.20 m³');
    expect(t).toContain('Piano × 2 — 3.00 m³');
    expect(t).toContain('Total: 3.20 m³');
    expect(t).toContain('With 10% buffer: 3.52 m³');
    expect(t).toContain('Suggested truck: Truck 1 (10.00 m³)');
    expect(t).toContain('Not counted (no furniture type): Piece 1 · Sofa');
    expect(t.join(' ')).not.toMatch(/\$|৳|price:/i);
    R.updateBusinessProfile(ctx, ws.id, { name: 'Fast Movers', phone: '1', volumeUnit: 'ft3' });
    t = texts(reportBlocks('volume', R.jobReportData(ctx, job.id), tx));
    expect(t).toContain('Total: 113.0 ft³');
  });
});

describe('job report PDFs', () => {
  it('shared header and "page x of y" on every page', async () => {
    const { job } = scenario();
    for (let i = 0; i < 70; i++) R.addJobBox(ctx, job.id, { name: `Box name ${i}` });
    const pdf = await buildJobReport('boxList', R.jobReportData(ctx, job.id), { ...tx, now: new Date(clock) });
    const pages = await pdfPagesText(pdf);
    expect(pages.length).toBeGreaterThan(2);
    pages.forEach((lines, i) => {
      expect(lines).toContain('Fast Movers');
      expect(lines).toContain('0400 111 222 · ABN 12 345');
      expect(lines).toContain('J-0001 · Box list');
      expect(lines).toContain('Ayesha Khan');
      expect(lines.at(-1)).toBe(`Page ${i + 1} of ${pages.length}`);
    });
    expect(reportFileName('pickup', 'J-0001')).toBe('BoxTap-J-0001-condition-pickup.pdf');
  });

  it('every report builds, including the hand and warning marks', async () => {
    const { job } = scenario();
    const d = R.jobReportData(ctx, job.id);
    for (const kind of ['boxList', 'pickup', 'delivery', 'loadUnload', 'volume'] as const) {
      const pages = await pdfPagesText(await buildJobReport(kind, d, tx));
      expect(pages.length, kind).toBeGreaterThan(0);
    }
    expect(await allText(await buildJobReport('loadUnload', d, tx))).toContain('Piece 1 · Sofa: Not found');
  });

  it('condition reports carry the disclaimer in the footer of every page; English text stays real text', async () => {
    const { job } = scenario();
    const pdf = await buildJobReport('delivery', R.jobReportData(ctx, job.id), tx);
    const text = await allText(pdf);
    expect(text).toContain('Box 1: OK at pickup -> Dented at delivery');
    expect(text).toContain('Customer refused to sign');
    for (const lines of await pdfPagesText(pdf)) expect(lines.join(' ')).toContain('It is not legal advice.');
  });

  it('WebP thumbnails are converted to JPEG before embedding; JPEG and PNG go in as they are', async () => {
    const doc = await PDFDocument.create();
    const toJpeg = vi.fn(async () => JPEG);
    expect(sniffImage(WEBP)).toBe('webp');
    expect(await embedImage(doc, WEBP, toJpeg)).not.toBeNull();
    expect(toJpeg).toHaveBeenCalledWith(WEBP, false);
    toJpeg.mockClear();
    expect(await embedImage(doc, JPEG, toJpeg)).not.toBeNull();
    expect(await embedImage(doc, PNG, toJpeg)).not.toBeNull();
    expect(toJpeg).not.toHaveBeenCalled();
    expect(await embedImage(doc, WEBP)).toBeNull(); // no converter: a grey "Photo not on this phone" box, never a crash

    const { job } = scenario();
    const photo = vi.fn(async (name: string) => (name.endsWith('.webp') ? WEBP : JPEG));
    const pdf = await buildJobReport('pickup', R.jobReportData(ctx, job.id), { ...tx, photo, toJpeg });
    expect(photo).toHaveBeenCalledTimes(3);
    expect(toJpeg).toHaveBeenCalledTimes(2); // the two WebP thumbnails
    expect(await pdfImageCount(pdf, 0)).toBeGreaterThanOrEqual(3);
  });

  it('over 10 MB offers smaller photos; "Smaller photos" re-compresses every thumbnail for the PDF only', async () => {
    expect(PDF_SHARE_LIMIT).toBe(10 * 1024 * 1024);
    expect(needsSmallerPhotos(PDF_SHARE_LIMIT + 1, false)).toBe(true);
    expect(needsSmallerPhotos(PDF_SHARE_LIMIT, false)).toBe(false);
    expect(needsSmallerPhotos(PDF_SHARE_LIMIT + 1, true)).toBe(false);
    const { job } = scenario();
    const toJpeg = vi.fn(async () => JPEG);
    const photo = async () => JPEG;
    await buildJobReport('pickup', R.jobReportData(ctx, job.id), { ...tx, photo, toJpeg, smallPhotos: true });
    expect(toJpeg).toHaveBeenCalledTimes(3);
    expect(toJpeg.mock.calls.every((c) => (c as unknown[])[1] === true)).toBe(true);
  });

  it('the logo replaces the business name in the header only when passed (the service passes it with Pro only)', async () => {
    const { job } = scenario();
    const d = R.jobReportData(ctx, job.id);
    const free = await buildJobReport('boxList', d, tx);
    const pro = await buildJobReport('boxList', d, { ...tx, logo: { bytes: PNG, mime: 'image/png' } });
    expect(await pdfImageCount(free)).toBe(0);
    expect((await pdfPagesText(free))[0]).toContain('Fast Movers');
    expect(await pdfImageCount(pro)).toBe(1);
    expect((await pdfPagesText(pro))[0]).not.toContain('Fast Movers');
  });
});
