// Crew mode (Phase 6): a phone handed to the crew shows only the big actions for one job. The crew can't delete,
// change business settings or erase (the service refuses too). Leaving needs the 4-digit PIN from Settings.
// The PIN only stops casual use; the screens never call it strong security.
import { useEffect, useState } from 'react';
import { ClipboardCheck, Languages, PackageCheck, PackageOpen, PenLine, Phone, Users } from 'lucide-react';
import { useApp } from '../../context';
import { navigate } from '../../router';
import { Button, Field, Group, Icon, Page, Row, Sheet, inputClass } from '../../ui';
import type { JobRow, StageSummary } from '../../../core/repo';
import { asciiDigits } from '../../../i18n/i18n';
import { showJobNumber } from './Jobs';

const pinInput = (value: string, set: (v: string) => void, label: string, autoFocus = false) => (
  <Field label={label}>
    <input className={`${inputClass} num tracking-[0.4em]`} type="password" inputMode="numeric" autoComplete="off" maxLength={4} autoFocus={autoFocus}
      value={value} onChange={(e) => set(asciiDigits(e.target.value).replace(/\D/g, '').slice(0, 4))} />
  </Field>
);

/** New PIN typed twice. Calls onSaved after the hash is stored. */
function PinSetForm({ onSaved }: { onSaved: () => void }) {
  const { db, workspace, t } = useApp();
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    if (!/^\d{4}$/.test(a)) { setError(t('rm.pin.bad')); return; }
    if (a !== b) { setError(t('rm.pin.mismatch')); return; }
    try { await db.setCrewPin(workspace!.id, a); onSaved(); } catch (e) { setError(t('error.generic', { msg: (e as Error).message })); }
  };
  return (
    <form onSubmit={(e) => { e.preventDefault(); void save(); }}>
      {pinInput(a, (v) => { setA(v); setError(null); }, t('rm.pin.new'), true)}
      {pinInput(b, (v) => { setB(v); setError(null); }, t('rm.pin.again'))}
      <p className="pt-1 text-footnote text-text-2">{t('rm.pin.note')}</p>
      {error && <p role="alert" className="mt-2 text-danger">{error}</p>}
      <Button type="submit" className="mt-3 w-full">{t('rm.pin.save')}</Button>
    </form>
  );
}

/** Settings → Crew PIN. */
export function CrewPinPage() {
  const { db, workspace, t, toast } = useApp();
  const [set, setSet] = useState<boolean | null>(null);
  useEffect(() => { void db.hasCrewPin(workspace!.id).then(setSet); }, [db, workspace]);
  return (
    <Page title={t('rm.pin.row')} back={() => navigate('/settings')}>
      <p className="pt-3 text-body" data-testid="pin-status">{set ? t('rm.pin.isSet') : set === false ? t('rm.pin.notSet') : ''}</p>
      <PinSetForm key={String(set)} onSaved={() => { toast(t('rm.pin.saved')); setSet(true); navigate('/settings'); }} />
    </Page>
  );
}

/** The job screen's crew mode switch. The first time, it asks for a PIN. */
export function CrewSwitch({ job }: { job: JobRow }) {
  const { db, workspace, t, setCrew } = useApp();
  const [askPin, setAskPin] = useState(false);
  const enter = async () => {
    await db.enterCrewMode(job.id);
    setCrew(job.id);
    navigate(`/job/${job.id}/crew`);
  };
  const tap = async () => {
    if (await db.hasCrewPin(workspace!.id)) await enter();
    else setAskPin(true);
  };
  return (
    <>
      <Group title={t('rm.crew.switch')} footer={t('rm.crew.switchHint')}>
        <Row title={t('rm.crew.turnOn')} lead={<Icon as={Users} size={20} className="text-accent" />} onClick={tap} />
      </Group>
      {askPin && (
        <Sheet labelledBy="crew-pin-title" onClose={() => setAskPin(false)}>
          <h2 id="crew-pin-title" className="text-title2">{t('rm.crew.setPinTitle')}</h2>
          <PinSetForm onSaved={() => { setAskPin(false); void enter(); }} />
          <Button variant="ghost" className="mt-1 w-full" onClick={() => setAskPin(false)}>{t('rm.crew.cancel')}</Button>
        </Sheet>
      )}
    </>
  );
}

const BIG = 'flex min-h-[72px] w-full items-center gap-4 rounded-lg px-5 text-title2 font-semibold active:opacity-80 disabled:opacity-40';

/** Crew mode screen: Load · Unload · Condition · Sign · Call office, a one-tap EN/BN switch, and Leave (PIN). */
export function CrewPage({ id }: { id: string }) {
  const { db, workspace, setWorkspace, lang, t, num, setCrew } = useApp();
  const [job, setJob] = useState<JobRow | null>(null);
  const [locks, setLocks] = useState<{ pickup: boolean; delivery: boolean } | null>(null);
  const [phone, setPhone] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [counts, setCounts] = useState<{ load: { done: number; total: number }; unload: { done: number; total: number } } | null>(null);
  useEffect(() => {
    void db.checkCounts(id).then(setCounts);
    if (location.pathname !== `/job/${id}/crew`) history.replaceState(null, '', `/job/${id}/crew`);
    void db.getJob(id).then((j) => setJob(j ?? null));
    void Promise.all([db.stageSummary(id, 'pickup'), db.stageSummary(id, 'delivery')])
      .then(([p, d]: StageSummary[]) => setLocks({ pickup: !!p!.locked, delivery: !!d!.locked }));
    void db.getBusinessProfile(workspace!.id).then((p) => setPhone(p?.phone ?? null));
  }, [db, id, workspace]);
  if (!job || !locks) return null;
  const stage = locks.pickup ? 'delivery' : 'pickup';
  const loadDone = !!counts && counts.load.total > 0 && counts.load.done >= counts.load.total;
  const progress = (c?: { done: number; total: number }) => (c && c.total > 0 ? ` · ${t('rm.crew.progress', { done: num(c.done), total: num(c.total) })}` : '');
  const switchLang = async () => {
    const next = lang === 'en' ? 'bn' : 'en';
    await db.setWorkspaceLanguage(workspace!.id, next);
    setWorkspace((await db.getWorkspace(workspace!.id)) ?? workspace);
  };
  const leave = async () => {
    if (await db.exitCrewMode(pin)) {
      setCrew(null);
      setLeaving(false);
      navigate(`/job/${id}`, true);
    } else {
      setError(t('rm.crew.wrongPin'));
      setPin('');
    }
  };
  return (
    <Page title={t('rm.crew.title', { job: showJobNumber(job.number, num) })}
      actions={<button type="button" onClick={() => void switchLang()}
        className="flex min-h-14 min-w-14 items-center gap-2 rounded-md px-3 text-headline font-semibold text-accent active:opacity-60">
        <Icon as={Languages} size={24} /><span lang={lang === 'en' ? 'bn' : 'en'}>{t('rm.crew.otherLang')}</span><span className="sr-only"> · {t('rm.crew.langLabel')}</span></button>}>
      <p className="pt-2 text-title2 text-text" data-testid="crew-customer">{job.customerName}</p>
      <nav aria-label={t('rm.crew.switch')} className="mt-4 flex flex-col gap-3" data-testid="crew-actions">
        {/* Usability item 17: buttons in the order the work happens, with how far along each count is. */}
        {(() => {
          const condition = (
            <button key="condition" type="button" className={`${BIG} bg-accent-fill text-on-accent`} onClick={() => navigate(`/job/${id}/condition/${stage}`)}>
              <Icon as={ClipboardCheck} size={32} />{t('rm.crew.condition')} · {t(stage === 'pickup' ? 'rm.stage.pickup' : 'rm.stage.delivery')}</button>
          );
          const sign = (
            <button key="sign" type="button" className={`${BIG} bg-accent-fill text-on-accent`} disabled={locks.pickup && locks.delivery} onClick={() => navigate(`/job/${id}/sign/${stage}`)}>
              <Icon as={PenLine} size={32} />{t('rm.crew.sign')} · {t(stage === 'pickup' ? 'rm.stage.pickup' : 'rm.stage.delivery')}</button>
          );
          const load = (
            <button key="load" type="button" className={`${BIG} bg-accent-fill text-on-accent`} onClick={() => navigate(`/job/${id}/check/load`)}>
              <Icon as={PackageCheck} size={32} />{t('rm.crew.load')}{progress(counts?.load)}</button>
          );
          // Unload stays tappable (a box can be left behind), but looks secondary and says why until loading is done.
          const unload = (
            <div key="unload">
              <button type="button" className={`${BIG} w-full ${loadDone ? 'bg-accent-fill text-on-accent' : 'border-2 border-separator bg-surface text-text-2'}`} onClick={() => navigate(`/job/${id}/check/unload`)}>
                <Icon as={PackageOpen} size={32} />{t('rm.crew.unload')}{progress(counts?.unload)}</button>
              {!loadDone && <p className="px-1 pt-1 text-subhead text-text-2">{t('rm.crew.loadFirst')}</p>}
            </div>
          );
          return locks.pickup ? [load, unload, condition, sign] : [condition, sign, load, unload];
        })()}
        {locks.pickup && locks.delivery && <p className="px-1 text-body text-text">{t('rm.crew.signDone')}</p>}
        {phone && (
          <a href={`tel:${phone.replace(/[^\d+]/g, '')}`} className={`${BIG} border-2 border-accent bg-surface text-text`}>
            <Icon as={Phone} size={32} className="text-accent" />{t('rm.crew.call')}</a>
        )}
      </nav>
      <Button variant="secondary" className="mt-8 min-h-14 w-full text-headline" onClick={() => { setLeaving(true); setPin(''); setError(null); }}>{t('rm.crew.leave')}</Button>
      {leaving && (
        <Sheet labelledBy="crew-leave-title" onClose={() => setLeaving(false)}>
          <h2 id="crew-leave-title" className="text-title2">{t('rm.crew.leave')}</h2>
          <form onSubmit={(e) => { e.preventDefault(); void leave(); }}>
            <p className="pt-2 text-body">{t('rm.crew.enterPin')}</p>
            {pinInput(pin, (v) => { setPin(v); setError(null); }, t('rm.pin.row'), true)}
            {error && <p role="alert" className="mt-1 text-danger">{error}</p>}
            <Button type="submit" className="mt-3 min-h-14 w-full">{t('rm.crew.unlock')}</Button>
            <Button variant="ghost" className="mt-1 w-full" onClick={() => setLeaving(false)}>{t('rm.crew.cancel')}</Button>
          </form>
        </Sheet>
      )}
    </Page>
  );
}
