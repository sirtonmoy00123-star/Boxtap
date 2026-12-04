// Removalist onboarding (plan §6), one screen since the usability review (item 9): business name and phone,
// country (and volume unit in Bangladesh), the data warning as one line, then Start. The optional details fold
// away; trucks and the recovery code come later (Settings → Trucks, and the first backup). Saving happens on Start,
// so there is no half-finished setup to lose.
import { useState } from 'react';
import { makeT } from '../../context';
import { Button, Field, inputClass } from '../../ui';
import type { Db } from '../../../core/db/client';
import type { Workspace } from '../../../core/repo';
import { asciiDigits, type Lang } from '../../../i18n/i18n';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const parseCapacity = (s: string): number => Number(asciiDigits(s).replace(',', '.').trim());

export function RemovalistSetup({ db, lang, onDone, onCancel }: {
  db: Db; lang: Lang; onDone: (ws: Workspace) => void; onCancel: () => void;
}) {
  const t = makeT(lang);
  const [biz, setBiz] = useState({ name: '', phone: '', email: '', abn: '', address: '' });
  const [country, setCountry] = useState<'AU' | 'BD'>(lang === 'bn' ? 'BD' : 'AU');
  const [unit, setUnit] = useState<'m3' | 'ft3'>('ft3'); // Bangladesh default (owner); Australia always m³
  const [more, setMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const create = async () => {
    if (!biz.name.trim() || !biz.phone.trim()) { setError(t('rm.business.required')); return; }
    if (biz.email.trim() && !EMAIL.test(biz.email.trim())) { setError(t('rm.business.emailBad')); setMore(true); return; }
    setError(null);
    setBusy(true);
    try {
      const ws = await db.createRemovalistWorkspace({
        language: lang, country, volumeUnit: country === 'AU' ? 'm3' : unit, trucks: [],
        name: biz.name, phone: biz.phone, email: biz.email || null, abnOrLicence: biz.abn || null, address: biz.address || null,
      });
      onDone(ws);
    } catch (e) {
      setError(t('error.generic', { msg: (e as Error).message }));
    } finally {
      setBusy(false);
    }
  };

  const f = (k: keyof typeof biz, label: string, max: number, type = 'text', auto?: string) => (
    <Field label={label}>
      <input className={inputClass} type={type} maxLength={max} autoComplete={auto} value={biz[k]}
        onChange={(e) => { setBiz({ ...biz, [k]: e.target.value }); setError(null); }} />
    </Field>
  );

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6 py-8 pt-[max(2rem,env(safe-area-inset-top))]">
      <form className="flex flex-col" onSubmit={(e) => { e.preventDefault(); void create(); }}>
        <h1 className="text-large-title font-bold">{t('rm.setup.businessTitle')}</h1>
        <p className="pb-2 text-text-2">{t('rm.setup.businessHint')}</p>
        {f('name', t('rm.business.name'), 80, 'text', 'organization')}
        {f('phone', t('rm.business.phone'), 30, 'tel', 'tel')}

        <fieldset className="py-2">
          <legend className="mb-1 text-subhead text-text-2">{t('rm.setup.countryTitle')}</legend>
          <div className="flex gap-2">
            {(['AU', 'BD'] as const).map((c) => (
              <Button key={c} variant={country === c ? 'primary' : 'secondary'} aria-pressed={country === c} className="flex-1" onClick={() => setCountry(c)}>
                {t(c === 'AU' ? 'rm.country.AU' : 'rm.country.BD')}
              </Button>
            ))}
          </div>
          <p className="pt-1 text-footnote text-text-2">{t(country === 'AU' ? 'rm.country.AUHint' : 'rm.country.BDHint')}</p>
        </fieldset>
        {country === 'BD' && (
          <fieldset className="py-2">
            <legend className="mb-1 text-subhead text-text-2">{t('rm.unit.title')}</legend>
            <div className="flex gap-2">
              {(['ft3', 'm3'] as const).map((u) => (
                <Button key={u} variant={unit === u ? 'primary' : 'secondary'} aria-pressed={unit === u} className="flex-1" onClick={() => setUnit(u)}>
                  {t(u === 'm3' ? 'rm.unit.m3' : 'rm.unit.ft3')}
                </Button>
              ))}
            </div>
          </fieldset>
        )}

        {more ? (
          <>
            {f('email', t('rm.business.email'), 120, 'email', 'email')}
            {f('abn', t('rm.business.abn'), 40)}
            {f('address', t('rm.business.address'), 200, 'text', 'street-address')}
          </>
        ) : (
          <Button variant="ghost" className="self-start px-0" onClick={() => setMore(true)}>{t('rm.setup.moreDetails')}</Button>
        )}

        <p className="mt-2 rounded-md bg-surface-2 p-3 text-subhead text-warning">{t('rm.setup.warningShort')}</p>
        {error && <p role="alert" className="mt-2 text-danger">{error}</p>}
        <Button type="submit" className="mt-3" disabled={busy}>{busy ? t('rm.setup.creating') : t('rm.setup.finish')}</Button>
        <Button variant="ghost" disabled={busy} onClick={onCancel}>{t('box.back')}</Button>
      </form>
    </div>
  );
}
