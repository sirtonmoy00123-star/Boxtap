import { useEffect, useState } from 'react';
import { useApp } from '../context';
import { navigate } from '../router';
import { Button, Sheet, Page, inputClass } from '../ui';
import { Logo } from '../Logo';
import { WorkerError } from '../../core/db/client';
import { DEFAULT_CONFIG } from '../../core/licensing/can';
import type { BinBox, BinItem, BinJob, Box } from '../../core/repo';
import { showJobNumber } from './removalist/Jobs';
import type { Key } from '../../i18n/i18n';

export function Bin() {
  const { db, workspace, t, num, showUpgrade } = useApp();
  const [bin, setBin] = useState<{ boxes: BinBox[]; items: BinItem[]; jobs: BinJob[] } | null>(null);
  const load = () => db.listBin(workspace!.id).then(setBin);
  useEffect(() => { void db.listBin(workspace!.id).then(setBin); }, [db, workspace]);
  const restore = async (fn: () => Promise<void>) => {
    try { await fn(); await load(); } catch (e) {
      if (e instanceof WorkerError && e.reason) showUpgrade(e.reason); else throw e;
    }
  };
  const empty = bin && bin.boxes.length === 0 && bin.items.length === 0 && bin.jobs.length === 0;
  return (
    <Page title={t('bin.title')} back={() => navigate('/settings')}>
      <p className="px-1 pt-2 text-footnote text-text-2">{t('bin.hint')}</p>
      {empty && <p className="py-10 text-center text-body text-text-2">{t('bin.empty')}</p>}
      {!empty && <ul className="group-list mt-4 overflow-hidden rounded-md bg-surface">
        {bin?.jobs.map((j) => (
          <li key={j.id} className="flex min-h-11 items-center justify-between gap-3 px-4 py-1.5 text-body">
            <span><span className="num">{showJobNumber(j.number, num)}</span> · {j.customerName}</span>
            <Button variant="secondary" onClick={() => restore(() => db.restoreJob(j.id))}>{t('bin.restore')}</Button>
          </li>
        ))}
        {bin?.boxes.map((b) => (
          <li key={b.id} className="flex min-h-11 items-center justify-between gap-3 px-4 py-1.5 text-body">
            <span>{b.job ? `${t(b.job.isPiece ? 'rm.piece.n' : 'rm.box.n', { n: b.job.seq })} · ${showJobNumber(b.job.number, num)}${b.name ? ` · ${b.name}` : ''}` : b.name || t('box.title', { n: b.number })}</span>
            <Button variant="secondary" onClick={() => restore(() => db.restoreBox(b.id))}>{t('bin.restore')}</Button>
          </li>
        ))}
        {bin?.items.map((i) => (
          <li key={i.id} className="flex min-h-11 items-center justify-between gap-3 px-4 py-1.5 text-body">
            <span>{i.name} <span className="text-text-2">· {t('box.title', { n: i.boxNumber })}</span></span>
            <Button variant="secondary" onClick={() => restore(() => db.restoreItem(i.id))}>{t('bin.restore')}</Button>
          </li>
        ))}
      </ul>}
    </Page>
  );
}

/** /b/:code opened from a camera app or link (API_CONTRACTS §5). Shows nothing about the code otherwise. */
export function LabelRoute({ code }: { code: string }) {
  const { db, workspace, setWorkspace, t, num, toast } = useApp();
  const [state, setState] = useState<'looking' | 'notMine' | 'spare'>('looking');
  const [boxes, setBoxes] = useState<Box[]>([]);
  const [jobNos, setJobNos] = useState<Record<string, string>>({});
  const [target, setTarget] = useState('');
  const c = code.toUpperCase();
  useEffect(() => {
    let live = true;
    void (async () => {
      const st = await db.labelStatus(c);
      if (!live) return;
      if (st.kind === 'unknown') { setState('notMine'); return; }
      // A label of another list on this phone: open that list (lists are never mixed, but they share the phone).
      if (st.workspaceId !== workspace?.id) {
        const other = await db.getWorkspace(st.workspaceId);
        if (!other) { setState('notMine'); return; }
        setWorkspace(other);
      }
      if (st.kind === 'box') { navigate(`/box/${st.boxId}`, true); return; }
      const list = await db.listBoxes(st.workspaceId);
      const jobIds = [...new Set(list.map((b) => b.jobId).filter((x): x is string => !!x))];
      const jobs = await Promise.all(jobIds.map((j) => db.getJob(j)));
      setJobNos(Object.fromEntries(jobs.filter((j) => !!j).map((j) => [j!.id, showJobNumber(j!.number, num)])));
      setBoxes(list);
      setState('spare');
    })();
    return () => { live = false; };
  }, [db, c, workspace?.id]); // eslint-disable-line react-hooks/exhaustive-deps -- setWorkspace changes identity every render
  if (state === 'looking') return null;
  if (state === 'spare') {
    const stick = async (boxId: string) => {
      await db.assignLabel(c, boxId);
      toast(t('spare.done'));
      navigate(`/box/${boxId}`, true);
    };
    const newBox = async () => {
      try {
        const b = await db.createBox(workspace!.id, {});
        await stick(b.id);
      } catch (e) {
        toast(t('error.generic', { msg: (e as Error).message }));
      }
    };
    return (
      <Page title={t('spare.title')} back={() => navigate('/')}>
        <p className="py-2">{t('spare.explain')}</p>
        <select className={inputClass} aria-label={t('spare.pick')} value={target} onChange={(e) => setTarget(e.target.value)}>
          <option value="">{t('spare.pick')}</option>
          {boxes.map((b) => <option key={b.id} value={b.id}>{b.jobId && b.jobSeq != null ? `${t(b.isPiece ? 'rm.piece.n' : 'rm.box.n', { n: b.jobSeq })} · ${jobNos[b.jobId] ?? ''}` : t('box.title', { n: b.number })}{b.name ? ` · ${b.name}` : ''}</option>)}
        </select>
        <Button className="mt-2 w-full" disabled={!target} onClick={() => void stick(target)}>{t('spare.stick')}</Button>
        <Button variant="secondary" className="mt-2 w-full" onClick={() => void newBox()}>{t('spare.newBox')}</Button>
      </Page>
    );
  }
  return (
    <Page title={t('label.notMine')} back={() => navigate('/')}>
      <p className="py-6">{t('label.notMine')}</p>
    </Page>
  );
}

/** Shown when the browser holds no Baksho data at all. */
export function NoDataLabel() {
  const { t } = useApp();
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-6 text-center">
      <Logo className="mb-2 h-14 self-center" />
      <h1 className="text-large-title font-semibold">{t('label.noData')}</h1>
      <Button onClick={() => navigate('/', true)}>{t('label.openApp')}</Button>
    </div>
  );
}

/**
 * Upgrade sheet (usability item 15): what the plan costs, how to pay, and a box to enter the licence key.
 * `reason` 'key' opens it from Settings, without a limit message.
 */
export function Upgrade({ reason, onClose }: { reason: string; onClose: () => void }) {
  const { db, t, workspace, toast } = useApp();
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [canVerify, setCanVerify] = useState<boolean | null>(null);
  const [active, setActive] = useState<string[]>([]);
  useEffect(() => {
    void db.canVerifyLicences().then(setCanVerify);
    void db.activePlanList().then(setActive);
  }, [db]);
  const limits = DEFAULT_CONFIG.free_limits;
  const n = reason === 'limit_boxes' ? limits.home_boxes : reason === 'limit_jobs' ? limits.removalist_active_jobs ?? 2 : limits.seller_items;
  const plan = workspace?.type === 'seller' ? 'seller_pro' : workspace?.type === 'removalist' ? 'removalist_pro' : 'move_pass';
  const offer = DEFAULT_CONFIG.plans[plan]?.offers[0];
  const activate = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const r = await db.addLicence(key);
      if (r.ok) {
        toast(t('licence.ok', { plan: t(`licence.plan.${r.plan}` as Key), date: r.endsAt }));
        onClose();
      } else setMsg(t(`licence.err.${r.reason}` as Key));
    } catch (e) {
      setMsg(t('error.generic', { msg: (e as Error).message }));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet labelledBy="upgrade-title" onClose={onClose}>
      <div>
        <h2 id="upgrade-title" className="text-title2 font-semibold">{t(reason === 'key' ? 'licence.title' : 'upgrade.title')}</h2>
        {reason !== 'key' && <p className="mt-2" data-testid="upgrade-reason">{t(`upgrade.${reason}` as Key, { n })}</p>}
        <p className="mt-2">{t(plan === 'seller_pro' ? 'upgrade.sellerPro' : plan === 'removalist_pro' ? 'upgrade.removalistPro' : 'upgrade.movePass')}</p>
        {offer && <p className="mt-2 text-headline" data-testid="upgrade-price">{t('licence.price', { price: offer.price, months: offer.months })}</p>}
        {active.includes(plan) && <p className="mt-2 text-subhead text-success">{t('licence.active')}</p>}
        <h3 className="mt-4 text-subhead font-semibold">{t('licence.howToPay')}</h3>
        <p className="mt-1 text-subhead">{offer?.pay || t('licence.askBoxtap')}</p>
        <form className="mt-4" onSubmit={(e) => { e.preventDefault(); void activate(); }}>
          <label className="block text-subhead text-text-2" htmlFor="licence-key">{t('licence.enter')}</label>
          <textarea id="licence-key" className={`${inputClass} mt-1 py-2 font-mono text-footnote`} rows={3} autoComplete="off" spellCheck={false}
            value={key} onChange={(e) => { setKey(e.target.value); setMsg(null); }} placeholder="BTK1.…" />
          <p role="status" aria-live="polite" className="min-h-6 text-subhead text-danger">{msg}</p>
          <Button type="submit" className="w-full" disabled={!key.trim() || busy}>{t('licence.activate')}</Button>
        </form>
        {canVerify === false && <p className="mt-2 text-subhead font-medium text-warning">{t('upgrade.soon')}</p>}
        <p className="mt-3 text-subhead text-text-2">{t('upgrade.never')}</p>
        <Button variant="secondary" className="mt-4 w-full" onClick={onClose}>{t('upgrade.later')}</Button>
      </div>
    </Sheet>
  );
}
