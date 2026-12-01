// Everything the job reports (PDFs) and the job CSV need, read in one call (Phase 6). Never gated.
import { type Ctx, num, str } from '../core';
import { getBusinessProfile } from './business';
import { checkState, type CheckState } from './events';
import { compareStages, stageSummary, type Comparison, type Stage, type StageSummary } from './condition';
import { getJob, jobNumber, type Job } from './jobs';
import { listJobPieces } from './pieces';
import { jobVolume, type JobVolume } from './volume';

export interface ReportPiece {
  id: string; isPiece: boolean; seq: number; name: string | null; room: string | null; fragile: boolean; openFirst: boolean;
  items: string[]; volumeItem: { nameEn: string | null; nameBn: string | null } | null;
}
export interface ReportSigner { role: 'customer' | 'crew_leader'; name: string; signedAt: string; png: Uint8Array | null }
export interface ReportStage { summary: StageSummary; signers: ReportSigner[] }
export interface ReportEvent {
  at: string; event: string; direction: 'load' | 'unload'; reason: string | null; note: string | null;
  isPiece: boolean; seq: number; otherJob: string | null;
}
export interface JobReportData {
  business: { name: string; phone: string; email: string | null; abnOrLicence: string | null; volumeUnit: 'm3' | 'ft3' };
  job: Job & { jobNumber: string };
  pieces: ReportPiece[];
  stages: Record<Stage, ReportStage>;
  comparison: Comparison;
  checks: Record<'load' | 'unload', CheckState>;
  events: ReportEvent[];
  volume: JobVolume;
}

export function jobReportData(ctx: Ctx, jobId: string): JobReportData {
  const job = getJob(ctx, jobId);
  if (!job || job.deletedAt) throw new Error('job not found');
  const b = getBusinessProfile(ctx, job.workspaceId);
  if (!b) throw new Error('business profile not found');
  const names = new Map(ctx.db.selectObjects(`SELECT id, name_en, name_bn FROM volume_catalogue WHERE workspace_id=?`, [job.workspaceId])
    .map((r) => [String(r.id), { nameEn: str(r.name_en), nameBn: str(r.name_bn) }]));
  const pieces = listJobPieces(ctx, jobId).map((p) => ({
    id: p.id, isPiece: p.isPiece, seq: p.jobSeq ?? 0, name: p.name, room: p.roomName, fragile: p.isFragile, openFirst: p.openFirst,
    items: ctx.db.selectValues(`SELECT name FROM items WHERE location_id=? AND deleted_at IS NULL ORDER BY created_at, id`, [p.id]).map(String),
    volumeItem: p.volumeItemId ? names.get(p.volumeItemId) ?? null : null,
  }));
  const stage = (s: Stage): ReportStage => ({
    summary: stageSummary(ctx, jobId, s),
    signers: ctx.db.selectObjects(`SELECT signer_role, signer_name, signed_at, signature_png FROM signoffs WHERE job_id=? AND stage=? ORDER BY signer_role DESC`, [jobId, s])
      .map((r) => ({ role: r.signer_role as ReportSigner['role'], name: String(r.signer_name), signedAt: String(r.signed_at), png: (r.signature_png as Uint8Array | null) ?? null })),
  });
  const events = ctx.db.selectObjects(`SELECT e.at, e.event, e.direction, e.reason, e.note, l.is_piece, l.job_seq, l.job_id AS box_job, oj.number AS other_number
      FROM job_events e LEFT JOIN locations l ON l.id = e.location_id LEFT JOIN jobs oj ON oj.id = l.job_id
      WHERE e.job_id=? ORDER BY e.at, e.id`, [jobId])
    .map((r) => ({
      at: String(r.at), event: String(r.event), direction: r.direction as 'load' | 'unload', reason: str(r.reason), note: str(r.note),
      isPiece: num(r.is_piece) === 1, seq: num(r.job_seq ?? 0),
      otherJob: r.box_job != null && r.box_job !== jobId && r.other_number != null ? jobNumber(num(r.other_number)) : null,
    }));
  return {
    business: { name: b.name, phone: b.phone, email: b.email, abnOrLicence: b.abnOrLicence, volumeUnit: b.volumeUnit },
    job: { ...job, jobNumber: jobNumber(job.number) },
    pieces,
    stages: { pickup: stage('pickup'), delivery: stage('delivery') },
    comparison: compareStages(ctx, jobId),
    checks: { load: checkState(ctx, jobId, 'load'), unload: checkState(ctx, jobId, 'unload') },
    events,
    volume: jobVolume(ctx, jobId),
  };
}
