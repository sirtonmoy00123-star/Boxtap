// Job CSV (Phase 6): one row per box or furniture piece of the job, with its contents, condition at pickup and
// delivery, and the load / unload result. Always free. UTF-8 with a BOM so Excel shows Bangla; formulas neutralised.
import type { Ctx } from '../core';
import { cell } from '../export';
import { jobReportData } from './reportData';

const HEADER = 'job,customer,kind,number,name,room,fragile,open_first,contents,size,pickup_condition,pickup_note,delivery_condition,delivery_note,loaded,unloaded,missing_reason,missing_note';

export function exportJobCsv(ctx: Ctx, jobId: string): string {
  const d = jobReportData(ctx, jobId);
  const yn = (b: boolean) => (b ? 'yes' : 'no');
  const rows = d.pieces.map((p) => {
    const rec = (s: 'pickup' | 'delivery') => d.stages[s].summary.pieces.find((x) => x.piece.id === p.id);
    const tags = (s: 'pickup' | 'delivery') => {
      const r = rec(s);
      return [...(r?.record?.tags ?? []), ...(r?.amendments.flatMap((a) => a.tags) ?? [])].filter((x, i, a) => a.indexOf(x) === i).join(';');
    };
    const done = (dir: 'load' | 'unload') => d.checks[dir].rows.find((x) => x.piece.id === p.id);
    const how = (dir: 'load' | 'unload') => { const r = done(dir)?.done; return r === 'manual' ? 'by hand' : r === 'scan' ? 'scanned' : ''; };
    const missing = done('unload')?.missing ?? done('load')?.missing ?? null;
    return [
      cell(d.job.jobNumber), cell(d.job.customerName), p.isPiece ? 'piece' : 'box', String(p.seq), cell(p.name), cell(p.room),
      yn(p.fragile), yn(p.openFirst), cell(p.items.join('; ')), cell(p.volumeItem?.nameEn ?? p.volumeItem?.nameBn ?? null),
      cell(tags('pickup')), cell(rec('pickup')?.record?.note), cell(tags('delivery')), cell(rec('delivery')?.record?.note),
      how('load'), how('unload'), cell(missing?.reason), cell(missing?.note),
    ].join(',');
  });
  return '﻿' + [HEADER, ...rows].join('\r\n') + '\r\n';
}
