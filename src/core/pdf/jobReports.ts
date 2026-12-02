// Removalist job reports (Phase 6): box list, condition report (pickup / delivery), load and unload summary,
// volume summary. A4, drawn with pdf-lib as text (never HTML). Lines that aren't Latin (Bangla) are drawn by the
// browser's text renderer as pictures, like labels. Photos are thumbnails; WebP ones are redrawn as JPEG first,
// because pdf-lib embeds only JPEG and PNG.
//
// What a report says is worked out first (reportBlocks, pure and tested), then drawn (buildJobReport).
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage, type RGB } from 'pdf-lib';
import { mm } from '../labels/layout';
import { pdfSafe, type TextRenderer } from '../labels/pdf';
import { formatVolume } from '../removalist/volumeMath';
import type { JobReportData, ReportPiece } from '../repo/removalist/reportData';
import type { ConditionPhoto, ConditionRecord, ConditionTag, Stage } from '../repo/removalist/condition';
import type { Key, Lang } from '../../i18n/i18n';

export type ReportKind = 'boxList' | 'pickup' | 'delivery' | 'loadUnload' | 'volume';
export const REPORT_KINDS: readonly ReportKind[] = ['boxList', 'pickup', 'delivery', 'loadUnload', 'volume'];
/** Files bigger than this are too big for many chat and mail apps: the share screen offers "Smaller photos". */
export const PDF_SHARE_LIMIT = 10 * 1024 * 1024;
/** True when a PDF is too big to share as it is and was made with full photos: offer "Smaller photos". */
export const needsSmallerPhotos = (bytes: number, smallPhotos: boolean): boolean => !smallPhotos && bytes > PDF_SHARE_LIMIT;

export type Translate = (key: Key, vars?: Record<string, string | number>) => string;
export interface ReportText { t: Translate; lang: Lang; date: (iso: string, withTime?: boolean) => string }

export type Block =
  | { k: 'h2'; text: string }
  | { k: 'h3'; text: string }
  | { k: 'p'; text: string; tone?: 'muted' | 'warn' | 'danger'; small?: boolean }
  | { k: 'mark'; mark: 'hand' | 'warn' | 'missing'; text: string }
  | { k: 'photos'; photos: { thumbName: string; caption: string[] }[] }
  | { k: 'signature'; label: string; name: string; when: string; png: Uint8Array | null; refused?: string }
  | { k: 'rule' };

export interface ReportModel { title: string; blocks: Block[]; disclaimer: string | null }

const pieceTitle = (tx: ReportText, p: { isPiece: boolean; seq: number; name: string | null }) =>
  [tx.t(p.isPiece ? 'rm.piece.n' : 'rm.box.n', { n: p.seq }), p.name].filter(Boolean).join(' · ');
const tagText = (tx: ReportText, tags: readonly ConditionTag[]) => (tags.length ? tags.map((x) => tx.t(`rm.tag.${x}` as Key)).join(', ') : tx.t('rm.cond.noTag'));
const handling = (p: ReportPiece) => [p.fragile ? 'FRAGILE' : '', p.openFirst ? 'OPEN FIRST' : ''].filter(Boolean).join(' · ');

function photoBlock(tx: ReportText, photos: readonly ConditionPhoto[]): Block[] {
  if (!photos.length) return [];
  return [{
    k: 'photos',
    photos: photos.map((p) => ({
      thumbName: p.thumbName,
      caption: [tx.date(p.capturedAt, true), p.source === 'library' ? tx.t('rm.cond.imported') : '', p.clockSuspect ? tx.t('rm.cond.clockWrong') : ''].filter(Boolean),
    })),
  }];
}

function conditionBlocks(tx: ReportText, d: JobReportData, stage: Stage): ReportModel {
  const { t } = tx;
  const st = d.stages[stage];
  const s = st.summary;
  const stageName = t(stage === 'pickup' ? 'rm.stage.pickup' : 'rm.stage.delivery');
  const blocks: Block[] = [];
  if (stage === 'delivery') {
    blocks.push({ k: 'h2', text: t('rm.cond.compareTitle') });
    const c = d.comparison;
    if (!c.changed.length && !c.missing.length) blocks.push({ k: 'p', text: t('rm.cond.noChanges') });
    for (const ch of c.changed) blocks.push({ k: 'p', tone: 'warn', text: t('rm.cond.changed', { what: pieceTitle(tx, { isPiece: ch.piece.isPiece, seq: ch.piece.jobSeq ?? 0, name: null }), before: tagText(tx, ch.pickup), after: tagText(tx, ch.delivery) }) });
    for (const m of c.missing) blocks.push({ k: 'p', tone: 'danger', text: t(m.why === 'missing_on_unload' ? 'rm.cond.missingUnload' : 'rm.cond.missingNotRecorded', { what: pieceTitle(tx, { isPiece: m.piece.isPiece, seq: m.piece.jobSeq ?? 0, name: null }) }) });
    blocks.push({ k: 'rule' });
  }
  blocks.push({ k: 'p', text: t('rm.cond.summary', { total: s.total, damage: s.withDamage }) });
  for (const pc of s.pieces) {
    const piece = d.pieces.find((p) => p.id === pc.piece.id);
    blocks.push({ k: 'h3', text: [pieceTitle(tx, { isPiece: pc.piece.isPiece, seq: pc.piece.jobSeq ?? 0, name: pc.piece.name }), piece?.room].filter(Boolean).join(' · ') });
    const recorded = !s.notRecorded.some((x) => x.id === pc.piece.id);
    blocks.push({ k: 'p', text: recorded ? tagText(tx, pc.record?.tags ?? []) : t('rm.cond.none'), tone: recorded ? undefined : 'muted' });
    if (pc.record?.note) blocks.push({ k: 'p', text: pc.record.note });
    blocks.push(...photoBlock(tx, pc.record?.photos ?? []));
    for (const a of pc.amendments as ConditionRecord[]) {
      blocks.push({ k: 'p', tone: 'warn', text: `${t('rm.cond.amendmentPrefix')}: ${a.note ?? ''} (${tx.date(a.createdAt, true)})` });
      if (a.tags.length) blocks.push({ k: 'p', text: tagText(tx, a.tags) });
      blocks.push(...photoBlock(tx, a.photos));
    }
  }
  blocks.push({ k: 'rule' }, { k: 'h2', text: t('rm.pdf.signOff') });
  if (s.locked) {
    const customer = st.signers.find((x) => x.role === 'customer');
    const crew = st.signers.find((x) => x.role === 'crew_leader');
    if (s.locked.customerRefused || !customer) blocks.push({ k: 'signature', label: t('rm.sign.customer'), name: '', when: '', png: null, refused: t('rm.sign.refused') });
    else blocks.push({ k: 'signature', label: t('rm.sign.customer'), name: customer.name, when: tx.date(customer.signedAt, true), png: customer.png });
    if (crew) blocks.push({ k: 'signature', label: t('rm.sign.crew'), name: crew.name, when: tx.date(crew.signedAt, true), png: crew.png });
    blocks.push({ k: 'p', text: t('rm.cond.signedOn', { when: tx.date(s.locked.at, true) }) });
    blocks.push({ k: 'p', text: t('rm.pdf.hashShort', { hash: `${s.locked.reportHash.slice(0, 12)}...${s.locked.reportHash.slice(-4)}` }) });
    blocks.push({ k: 'p', small: true, tone: 'muted', text: t('rm.pdf.hashFull', { hash: s.locked.reportHash }) });
  } else {
    blocks.push({ k: 'p', tone: 'warn', text: t('rm.pdf.notSigned') });
  }
  blocks.push({ k: 'p', small: true, text: t('rm.sign.disclaimer') });
  return { title: t('rm.pdf.condTitle', { stage: stageName }), blocks, disclaimer: t('rm.sign.disclaimer') };
}

function boxListBlocks(tx: ReportText, d: JobReportData): ReportModel {
  const { t } = tx;
  const blocks: Block[] = [{ k: 'p', text: t('rm.pdf.pieceCounts', { boxes: d.pieces.filter((p) => !p.isPiece).length, pieces: d.pieces.filter((p) => p.isPiece).length }) }];
  for (const p of d.pieces) {
    blocks.push({ k: 'h3', text: pieceTitle(tx, p) });
    const where = [p.room, handling(p)].filter(Boolean).join(' · ');
    if (where) blocks.push({ k: 'p', text: where, tone: p.fragile || p.openFirst ? 'danger' : undefined });
    if (p.items.length) for (const i of p.items) blocks.push({ k: 'p', text: `- ${i}` });
    else blocks.push({ k: 'p', tone: 'muted', text: t('rm.pdf.noContents') });
  }
  return { title: t('rm.pdf.boxListTitle'), blocks, disclaimer: null };
}

function loadBlocks(tx: ReportText, d: JobReportData): ReportModel {
  const { t } = tx;
  const blocks: Block[] = [];
  for (const dir of ['load', 'unload'] as const) {
    const c = d.checks[dir];
    blocks.push({ k: 'h2', text: t(dir === 'load' ? 'rm.load.start' : 'rm.unload.start') });
    blocks.push({ k: 'p', text: t(dir === 'load' ? 'rm.load.counter' : 'rm.unload.counter', { done: c.done, total: c.total }) });
    const missing = c.rows.filter((r) => r.missing);
    if (missing.length) blocks.push({ k: 'p', tone: 'muted', text: t('rm.pdf.missingTitle') });
    for (const r of missing) {
      const why = t(`rm.reason.${r.missing!.reason}` as Key);
      blocks.push({ k: 'mark', mark: 'missing', text: `${pieceTitle(tx, { isPiece: r.piece.isPiece, seq: r.piece.jobSeq ?? 0, name: r.piece.name })}: ${why}${r.missing!.note ? ` — ${r.missing!.note}` : ''}` });
    }
    const evs = d.events.filter((e) => e.direction === dir);
    const hand = evs.filter((e) => e.event === (dir === 'load' ? 'manual_loaded' : 'manual_unloaded'));
    if (hand.length) blocks.push({ k: 'p', tone: 'muted', text: t('rm.pdf.handTitle') });
    for (const e of hand) blocks.push({ k: 'mark', mark: 'hand', text: t('rm.pdf.handRow', { what: pieceTitle(tx, { isPiece: e.isPiece, seq: e.seq, name: null }), when: tx.date(e.at, true) }) });
    const wrong = evs.filter((e) => e.event === 'wrong_job_scan');
    if (wrong.length) blocks.push({ k: 'p', tone: 'muted', text: t('rm.pdf.wrongTitle') });
    for (const e of wrong) blocks.push({ k: 'mark', mark: 'warn', text: t('rm.pdf.wrongRow', { what: pieceTitle(tx, { isPiece: e.isPiece, seq: e.seq, name: null }), job: e.otherJob ?? '?', when: tx.date(e.at, true) }) });
    blocks.push({ k: 'rule' });
  }
  return { title: t('rm.pdf.loadTitle'), blocks, disclaimer: null };
}

function volumeBlocks(tx: ReportText, d: JobReportData): ReportModel {
  const { t, lang } = tx;
  const v = d.volume;
  const unit = d.business.volumeUnit;
  const vol = (m3: number) => formatVolume(m3, unit, lang);
  const nm = (x: { nameEn: string | null; nameBn: string | null; name?: string | null }) => x.name ?? (lang === 'bn' ? x.nameBn ?? x.nameEn : x.nameEn ?? x.nameBn) ?? '';
  const blocks: Block[] = [];
  if (v.counted.length) blocks.push({ k: 'h2', text: t('rm.vol.counted') });
  for (const g of v.counted) blocks.push({ k: 'p', text: `${t('rm.vol.groupLine', { name: nm(g.item), n: g.count })} — ${vol(g.item.m3 * g.count)}` });
  if (v.uncounted.length) blocks.push({ k: 'p', tone: 'warn', text: t('rm.vol.uncounted', { list: v.uncounted.map((p) => pieceTitle(tx, { isPiece: p.isPiece, seq: p.jobSeq ?? 0, name: p.name })).join(', ') }) });
  blocks.push({ k: 'h2', text: t('rm.vol.lines') });
  if (!v.lines.length) blocks.push({ k: 'p', tone: 'muted', text: t('rm.vol.noLines') });
  for (const l of v.lines) blocks.push({ k: 'p', text: `${t('rm.vol.groupLine', { name: nm(l), n: l.quantity })} — ${vol(l.m3Each * l.quantity)}` });
  blocks.push({ k: 'rule' });
  blocks.push({ k: 'h3', text: `${t('rm.vol.total')}: ${vol(v.totalM3)}` });
  blocks.push({ k: 'p', text: t('rm.vol.withBuffer', { pct: v.bufferPct, needed: vol(v.neededM3) }) });
  const tr = v.truck;
  if (tr.kind === 'fits') blocks.push({ k: 'p', text: t('rm.vol.truck', { name: tr.truck.name, size: vol(tr.truck.capacityM3) }) });
  else if (tr.kind === 'tooBig') blocks.push({ k: 'p', tone: 'warn', text: t('rm.vol.tooBig', { name: tr.largest.name, size: vol(tr.largest.capacityM3) }) });
  else blocks.push({ k: 'p', tone: 'muted', text: t('rm.vol.noTrucks') });
  blocks.push({ k: 'p', small: true, tone: 'muted', text: t('rm.vol.noPrices') });
  return { title: t('rm.pdf.volumeTitle'), blocks, disclaimer: null };
}

/** What each report says, in the reader's language. */
export function reportBlocks(kind: ReportKind, d: JobReportData, tx: ReportText): ReportModel {
  switch (kind) {
    case 'boxList': return boxListBlocks(tx, d);
    case 'pickup': return conditionBlocks(tx, d, 'pickup');
    case 'delivery': return conditionBlocks(tx, d, 'delivery');
    case 'loadUnload': return loadBlocks(tx, d);
    case 'volume': return volumeBlocks(tx, d);
  }
}

// Images -----------------------------------------------------------------------------------------

/** Redraws a picture as a JPEG (the browser does it with a canvas). `small`: for "Smaller photos". */
export type JpegConverter = (bytes: Uint8Array, small: boolean) => Promise<Uint8Array | null>;

export function sniffImage(b: Uint8Array): 'jpeg' | 'png' | 'webp' | 'other' {
  if (b[0] === 0xff && b[1] === 0xd8) return 'jpeg';
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'png';
  if (b.length > 12 && String.fromCharCode(b[0]!, b[1]!, b[2]!, b[3]!) === 'RIFF' && String.fromCharCode(b[8]!, b[9]!, b[10]!, b[11]!) === 'WEBP') return 'webp';
  return 'other';
}

/**
 * JPEG and PNG go in as they are; anything else (WebP) is converted to JPEG first. With `small`, every photo is
 * re-compressed (for the PDF only; the stored photo never changes). Returns null if it can't be shown.
 */
export async function embedImage(doc: PDFDocument, bytes: Uint8Array, toJpeg?: JpegConverter, small = false): Promise<PDFImage | null> {
  const kind = sniffImage(bytes);
  if (small && toJpeg) {
    const j = await toJpeg(bytes, true).catch(() => null);
    if (j) { try { return await doc.embedJpg(j); } catch { /* fall through */ } }
  }
  try {
    if (kind === 'jpeg') return await doc.embedJpg(bytes);
    if (kind === 'png') return await doc.embedPng(bytes);
  } catch { /* try converting */ }
  if (toJpeg) {
    const j = await toJpeg(bytes, false).catch(() => null);
    if (j) { try { return await doc.embedJpg(j); } catch { return null; } }
  }
  return null;
}

// Drawing ----------------------------------------------------------------------------------------

export interface ReportOptions extends ReportText {
  renderText?: TextRenderer;
  /** Only with Removalist Pro (logo_branding); otherwise the business name is shown. */
  logo?: { bytes: Uint8Array; mime: 'image/png' | 'image/jpeg' } | null;
  /** The stored thumbnail of a condition photo, as saved (often WebP). */
  photo?: (thumbName: string) => Promise<Uint8Array | null>;
  toJpeg?: JpegConverter;
  smallPhotos?: boolean;
  now?: Date;
}

const A4 = { w: mm(210), h: mm(297) };
const M = mm(15);
const CW = A4.w - 2 * M;
const HEADER_H = mm(30);
const FOOTER_H = mm(16);
const BLACK = rgb(0, 0, 0);
const GREY = rgb(0.38, 0.38, 0.38);
const WARN = rgb(0.6, 0.35, 0);
const RED = rgb(0.7, 0, 0);

/** Symbols the built-in fonts lack, written with ones they have, so English reports stay real text. */
const latinize = (s: string) => s.replace(/→/g, '->').replace(/…/g, '...').replace(/•/g, '-').replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
const latin = (s: string) => pdfSafe(s) === s.normalize('NFC');

/** Splits text into lines that fit `maxW` (Latin: measured; other scripts: by length, drawn as pictures). */
function wrap(s: string, font: PDFFont, size: number, maxW: number): string[] {
  const words = latinize(s).split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  const fits = (x: string) => (latin(x) ? font.widthOfTextAtSize(pdfSafe(x), size) <= maxW : x.length <= Math.floor(maxW / (size * 0.62)));
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (fits(next) || !cur) cur = next;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  // A single word longer than the line (a hash) is cut.
  return lines.flatMap((l) => {
    if (fits(l)) return [l];
    const out: string[] = [];
    let part = '';
    for (const ch of l) { if (part && !fits(part + ch)) { out.push(part); part = ''; } part += ch; }
    if (part) out.push(part);
    return out;
  });
}

export async function buildJobReport(kind: ReportKind, d: JobReportData, o: ReportOptions): Promise<Uint8Array> {
  const model = reportBlocks(kind, d, o);
  const doc = await PDFDocument.create();
  doc.setTitle(`${d.job.jobNumber} ${model.title}`);
  doc.setProducer('BoxTap');
  doc.setCreationDate(o.now ?? new Date());
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const dings = await doc.embedFont(StandardFonts.ZapfDingbats);
  const logo = o.logo ? await embedImage(doc, o.logo.bytes) : null;

  const drawText = async (page: PDFPage, raw: string, x: number, y: number, size: number, font: PDFFont, color: RGB = BLACK, maxW = A4.w - M - x) => {
    const s = latinize(raw);
    if (o.renderText && !latin(s)) {
      const img = await doc.embedPng((await o.renderText(s, size)).png);
      const h = size * 1.25;
      let w = (img.width / img.height) * h;
      let ih = h;
      if (w > maxW) { ih = (maxW / w) * h; w = maxW; }
      page.drawImage(img, { x, y: y - size * 0.25, width: w, height: ih });
    } else {
      page.drawText(pdfSafe(s), { x, y, size, font, color, maxWidth: maxW });
    }
  };

  const header = async (page: PDFPage) => {
    const top = A4.h - M;
    let y: number;
    if (logo) {
      const h = mm(14);
      let w = (logo.width / logo.height) * h;
      let ih = h;
      if (w > mm(60)) { ih = (mm(60) / w) * h; w = mm(60); }
      page.drawImage(logo, { x: M, y: top - ih, width: w, height: ih });
      y = top - h - 10;
    } else {
      y = top - 14;
      await drawText(page, d.business.name, M, y, 14, bold, BLACK, CW / 2);
      y -= 14;
    }
    await drawText(page, [d.business.phone, d.business.abnOrLicence].filter(Boolean).join(' · '), M, y, 9, regular, GREY, CW / 2);
    // Right column: job number, customer, date.
    const rx = M + CW / 2 + 10;
    await drawText(page, `${d.job.jobNumber} · ${model.title}`, rx, top - 12, 11, bold, BLACK, CW / 2 - 10);
    await drawText(page, d.job.customerName, rx, top - 26, 10, regular, BLACK, CW / 2 - 10);
    await drawText(page, o.date((o.now ?? new Date()).toISOString()), rx, top - 39, 9, regular, GREY, CW / 2 - 10);
    page.drawLine({ start: { x: M, y: A4.h - M - HEADER_H + 6 }, end: { x: A4.w - M, y: A4.h - M - HEADER_H + 6 }, thickness: 0.7, color: rgb(0.75, 0.75, 0.75) });
  };

  let page!: PDFPage;
  let y = 0;
  const bottom = M + FOOTER_H;
  const newPage = async () => {
    page = doc.addPage([A4.w, A4.h]);
    await header(page);
    y = A4.h - M - HEADER_H - 6;
  };
  const ensure = async (h: number) => { if (y - h < bottom) await newPage(); };
  await newPage();

  const toneColor = (tone?: 'muted' | 'warn' | 'danger') => (tone === 'muted' ? GREY : tone === 'warn' ? WARN : tone === 'danger' ? RED : BLACK);
  const para = async (text: string, size: number, font: PDFFont, color: RGB, x = M, maxW = CW) => {
    for (const line of wrap(text, font, size, maxW)) {
      await ensure(size * 1.45);
      y -= size * 1.2;
      await drawText(page, line, x, y, size, font, color, maxW);
      y -= size * 0.25;
    }
  };

  for (const b of model.blocks) {
    switch (b.k) {
      case 'h2':
        await ensure(40);
        y -= 10;
        await para(b.text, 13, bold, BLACK);
        y -= 2;
        break;
      case 'h3':
        await ensure(34);
        y -= 6;
        await para(b.text, 11.5, bold, BLACK);
        break;
      case 'p':
        await para(b.text, b.small ? 7.5 : 10, regular, toneColor(b.tone));
        break;
      case 'mark': {
        await ensure(16);
        const glyph = b.mark === 'hand' ? '☛' : b.mark === 'warn' ? '✖' : '✗';
        page.drawText(glyph, { x: M, y: y - 12, size: 10, font: dings, color: b.mark === 'hand' ? BLACK : RED });
        await para(b.text, 10, regular, BLACK, M + 16, CW - 16);
        break;
      }
      case 'rule':
        await ensure(12);
        y -= 6;
        page.drawLine({ start: { x: M, y }, end: { x: A4.w - M, y }, thickness: 0.5, color: rgb(0.85, 0.85, 0.85) });
        y -= 4;
        break;
      case 'photos': {
        // Two per row; each keeps its shape inside its cell, with its caption under it.
        const gap = mm(5);
        const cell = (CW - gap) / 2;
        const maxH = mm(60);
        for (let i = 0; i < b.photos.length; i += 2) {
          const row = b.photos.slice(i, i + 2);
          const imgs = await Promise.all(row.map(async (p) => {
            const bytes = o.photo ? await o.photo(p.thumbName).catch(() => null) : null;
            return bytes ? embedImage(doc, bytes, o.toJpeg, !!o.smallPhotos) : null;
          }));
          const sizes = imgs.map((img) => {
            if (!img) return { w: cell, h: mm(20) };
            let w = cell;
            let h = (img.height / img.width) * w;
            if (h > maxH) { w = (maxH / h) * w; h = maxH; }
            return { w, h };
          });
          const capLines = Math.max(...row.map((p) => p.caption.length));
          const rowH = Math.max(...sizes.map((s) => s.h)) + capLines * 10 + 8;
          await ensure(rowH);
          const top = y - 4;
          for (const [j, p] of row.entries()) {
            const x = M + j * (cell + gap);
            const img = imgs[j];
            const s = sizes[j]!;
            if (img) page.drawImage(img, { x, y: top - s.h, width: s.w, height: s.h });
            else {
              page.drawRectangle({ x, y: top - s.h, width: s.w, height: s.h, color: rgb(0.93, 0.93, 0.93) });
              await drawText(page, o.t('rm.pdf.photoMissing'), x + 6, top - s.h / 2 - 3, 8, regular, GREY, s.w - 12);
            }
            let cy = top - s.h - 9;
            for (const c of p.caption) { await drawText(page, c, x, cy, 7.5, regular, c === p.caption[0] ? GREY : WARN, cell); cy -= 10; }
          }
          y = top - rowH + 4;
        }
        break;
      }
      case 'signature': {
        const h = mm(22);
        await ensure(h + 34);
        y -= 12;
        await drawText(page, b.label, M, y, 10, bold, BLACK);
        if (b.refused) {
          y -= 14;
          await drawText(page, b.refused, M, y, 10, regular, RED);
          y -= 6;
          break;
        }
        if (b.png) {
          const img = await embedImage(doc, b.png);
          if (img) {
            let w = (img.width / img.height) * h;
            let ih = h;
            if (w > mm(80)) { ih = (mm(80) / w) * h; w = mm(80); }
            page.drawImage(img, { x: M, y: y - 4 - ih, width: w, height: ih });
          }
        }
        page.drawLine({ start: { x: M, y: y - 4 - h }, end: { x: M + mm(80), y: y - 4 - h }, thickness: 0.5, color: GREY });
        y -= h + 16;
        await drawText(page, `${b.name} · ${b.when}`, M, y, 9, regular, GREY);
        y -= 4;
        break;
      }
    }
  }

  // Footer on every page, now that the number of pages is known.
  const pages = doc.getPages();
  for (const [i, p] of pages.entries()) {
    if (model.disclaimer) {
      for (const [j, line] of wrap(model.disclaimer, regular, 7, CW).entries()) await drawText(p, line, M, M + FOOTER_H - 10 - j * 8.5, 7, regular, GREY, CW);
    }
    const label = o.t('rm.pdf.page', { x: i + 1, y: pages.length });
    const w = latin(label) ? regular.widthOfTextAtSize(label, 8) : 40;
    await drawText(p, label, A4.w - M - w, M - 2, 8, regular, GREY, 80);
  }
  return doc.save();
}

/** A file name for the report: "BoxTap-J-0042-condition-pickup.pdf". */
export function reportFileName(kind: ReportKind, jobNumber: string): string {
  const part = { boxList: 'box-list', pickup: 'condition-pickup', delivery: 'condition-delivery', loadUnload: 'load-unload', volume: 'volume' }[kind];
  return `BoxTap-${jobNumber}-${part}.pdf`;
}
