// Share section of the job screen (Phase 6): every report as a PDF plus the job CSV, through the phone's share
// sheet or a download. A PDF over 10 MB offers "Smaller photos" (thumbnails re-compressed for the PDF only).
import { useState } from 'react';
import { FileSpreadsheet, FileText } from 'lucide-react';
import { useApp } from '../../context';
import { Button, Group, Icon, Row } from '../../ui';
import type { JobRow, Stage } from '../../../core/repo';
import { jobNumber } from '../../../core/repo/removalist/jobs';
import { canvasJpeg, shareFile } from '../../../core/share/shareFile';
import type { ReportKind } from '../../../core/pdf/jobReports';
import type { Key } from '../../../i18n/i18n';

const ROW_KEY: Record<ReportKind | 'csv', Key> = {
  boxList: 'rm.share.boxList', pickup: 'rm.share.pickup', delivery: 'rm.share.delivery', loadUnload: 'rm.share.loadUnload', volume: 'rm.share.volume', csv: 'rm.share.csv',
};

/** Builds report files in the screen's language. Business logo only with Removalist Pro (the service decides). */
export function useJobFiles() {
  const { db, workspace, t, lang, date } = useApp();
  const reportName = (kind: ReportKind | 'csv') => (kind === 'pickup' || kind === 'delivery'
    ? t('rm.pdf.condTitle', { stage: t(kind === 'pickup' ? 'rm.stage.pickup' : 'rm.stage.delivery') })
    : t(({ boxList: 'rm.pdf.boxListTitle', loadUnload: 'rm.pdf.loadTitle', volume: 'rm.pdf.volumeTitle', csv: 'rm.share.csv' } as const)[kind]));
  const make = async (jobId: string, kind: ReportKind | 'csv', small = false): Promise<{ file: File; message: string }> => {
    const job = await db.getJob(jobId);
    if (!job) throw new Error('job not found');
    const profile = await db.getBusinessProfile(job.workspaceId);
    const message = t('rm.share.message', { job: jobNumber(job.number), report: reportName(kind), business: profile?.name ?? workspace?.name ?? '' });
    if (kind === 'csv') {
      const csv = await db.exportJobCsv(jobId);
      return { file: new File([csv], `BoxTap-${jobNumber(job.number)}.csv`, { type: 'text/csv;charset=utf-8' }), message };
    }
    const [{ buildJobReport, reportFileName }, { canvasTextRenderer }, { readPhotoFile }] = await Promise.all([
      import('../../../core/pdf/jobReports'), import('../../../core/labels/textImage'), import('../../../core/photos/store'),
    ]);
    const [data, logo] = await Promise.all([db.jobReportData(jobId), db.reportLogo(job.workspaceId)]);
    const pdf = await buildJobReport(kind, data, {
      t, lang, date: (iso, withTime) => date(iso, withTime), renderText: canvasTextRenderer, logo, smallPhotos: small, toJpeg: canvasJpeg,
      photo: async (name) => { const b = await readPhotoFile(name); return b ? new Uint8Array(await b.arrayBuffer()) : null; },
    });
    return { file: new File([new Uint8Array(pdf)], reportFileName(kind, data.job.jobNumber), { type: 'application/pdf' }), message };
  };
  return { make };
}

/** Shares a file and tells the user what happened. Keeps a PDF that was too big, for "Smaller photos". */
export function useShare() {
  const { t, toast } = useApp();
  const { make } = useJobFiles();
  const [busy, setBusy] = useState(false);
  const [tooBig, setTooBig] = useState<{ jobId: string; kind: ReportKind; file: File; message: string } | null>(null);
  const send = async (file: File, message: string) => {
    const how = await shareFile(file, message);
    if (how === 'downloaded') toast(t('rm.share.saved'));
  };
  const share = async (jobId: string, kind: ReportKind | 'csv', small = false) => {
    if (busy) return;
    setBusy(true);
    setTooBig(null);
    try {
      const { needsSmallerPhotos } = await import('../../../core/pdf/jobReports');
      const { file, message } = await make(jobId, kind, small);
      if (kind !== 'csv' && needsSmallerPhotos(file.size, small)) { setTooBig({ jobId, kind, file, message }); return; }
      await send(file, message);
    } catch (e) {
      toast(t('error.generic', { msg: (e as Error).message }));
    } finally {
      setBusy(false);
    }
  };
  return { busy, tooBig, share, send, clearTooBig: () => setTooBig(null) };
}

function TooBigPanel({ s }: { s: ReturnType<typeof useShare> }) {
  const { t, num } = useApp();
  if (!s.tooBig) return null;
  const big = s.tooBig;
  return (
    <div role="alertdialog" aria-label={t('rm.share.smaller')} className="mt-2 rounded-md bg-surface-2 p-3" data-testid="too-big">
      <p className="text-body">{t('rm.share.tooBig', { size: num(Math.round((big.file.size / 1024 / 1024) * 10) / 10) })}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button onClick={() => void s.share(big.jobId, big.kind, true)}>{t('rm.share.smaller')}</Button>
        <Button variant="secondary" onClick={() => { s.clearTooBig(); void s.send(big.file, big.message); }}>{t('rm.share.anyway')}</Button>
      </div>
    </div>
  );
}

export function ShareSection({ job }: { job: JobRow }) {
  const { t } = useApp();
  const s = useShare();
  // Usability item 10: the six report rows fold into one "Reports" row until it is tapped.
  const [open, setOpen] = useState(false);
  const kinds: (ReportKind | 'csv')[] = ['boxList', 'pickup', 'delivery', 'loadUnload', 'volume', 'csv'];
  return (
    <>
      <Group title={t('rm.section.share')} footer={s.busy ? t('rm.share.making') : t('rm.share.footer')} label={t('rm.section.share')}>
        <Row title={t('rm.share.reports')} detail={open ? undefined : t('rm.share.reportsHint')} aria-expanded={open}
          lead={<Icon as={FileText} size={20} className="text-accent" />} onClick={() => setOpen(!open)} />
        {open && kinds.map((k) => (
          <Row key={k} title={t(ROW_KEY[k])} disabled={s.busy} lead={<Icon as={k === 'csv' ? FileSpreadsheet : FileText} size={20} className="text-accent" />}
            onClick={() => void s.share(job.id, k)} />
        ))}
      </Group>
      <TooBigPanel s={s} />
    </>
  );
}

/** After a sign-off: send the condition report to the customer straight away. */
export function SendToCustomer({ jobId, stage }: { jobId: string; stage: Stage }) {
  const { t } = useApp();
  const s = useShare();
  return (
    <div className="mt-2">
      <Button className="w-full" disabled={s.busy} onClick={() => void s.share(jobId, stage)}>{s.busy ? t('rm.share.making') : t('rm.share.sendNow')}</Button>
      <TooBigPanel s={s} />
    </div>
  );
}
