import { useCallback, useEffect, useRef, useState } from 'react';
import { PackageOpen, Printer, Sofa, TriangleAlert, X } from 'lucide-react';
import { useApp } from '../context';
import { navigate } from '../router';
import { Button, Field, Icon, IconButton, LabelTag, Page, TextSheet, inputClass } from '../ui';
import { WorkerError } from '../../core/db/client';
import type { Box, Item, ItemThumb, JobRow, Room, VolumeItem } from '../../core/repo';
import { showJobNumber } from './removalist/Jobs';
import type { Key } from '../../i18n/i18n';
import { ItemThumbButton, PhotoStrip } from './Photos';
import { SellerItems, toInt, toMinor } from './Seller';

type Draft = { name: string; spot: string; notes: string };
type RoomSheet = { kind: 'new' } | { kind: 'rename'; roomId: string; current: string };

/** Usability item 4: the rooms a Home box is most likely to go in, shown as one-tap chips. */
const PRESET_ROOMS = ['room.preset.kitchen', 'room.preset.bedroom', 'room.preset.living', 'room.preset.bathroom', 'room.preset.garage'] as const;
/** Usability item 14: Bangladesh-only furniture types are hidden for Australian businesses. */
const isBdOnly = (v: VolumeItem) => v.isDefault && /\(BD\)\s*$/.test(v.nameEn ?? '');

/**
 * Box screen. Name, where and notes save themselves 500 ms after typing stops (ADR-023: no Save button), and
 * right away when leaving the screen or the app, so nothing typed is lost.
 */
export function BoxPage({ id }: { id: string }) {
  const { db, workspace, t, num, lang, showUpgrade, toast } = useApp();
  const [box, setBox] = useState<Box | null | undefined>(undefined);
  const [items, setItems] = useState<Item[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [draft, setDraft] = useState<Draft>({ name: '', spot: '', notes: '' });
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [newItem, setNewItem] = useState('');
  const [newQty, setNewQty] = useState('1');
  const [newPrice, setNewPrice] = useState('');
  const [thumbs, setThumbs] = useState<Record<string, ItemThumb>>({});
  // Removalist: the job this box or piece belongs to, and the box sizes / furniture types to pick from.
  const [job, setJob] = useState<JobRow | null>(null);
  const [sizes, setSizes] = useState<VolumeItem[]>([]);
  const [volumeItemId, setVolumeItemId] = useState<string | null>(null);
  const [roomSheet, setRoomSheet] = useState<RoomSheet | null>(null);
  const pending = useRef<Draft | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const live = useRef(true);

  const reloadItems = useCallback(async () => {
    setItems(await db.listItems(id));
    setThumbs(await db.itemThumbs(id));
  }, [db, id]);

  // resetDraft only on first load, so tapping Fragile etc. never wipes typing (review finding 8).
  const load = useCallback(async (resetDraft = false) => {
    const b = await db.getBox(id);
    setBox(b && !b.deletedAt ? b : null);
    if (b) {
      if (resetDraft) setDraft({ name: b.name ?? '', spot: b.spot ?? '', notes: b.notes ?? '' });
      await reloadItems();
      if (b.jobId) {
        const [j, rs, cat, piece] = await Promise.all([db.getJob(b.jobId), db.listJobRooms(b.jobId), db.listVolumeCatalogue(b.workspaceId), db.getJobPiece(id)]);
        setJob(j ?? null);
        setRooms(rs);
        setSizes(cat.filter((c) => c.kind === (b.isPiece ? 'furniture' : 'box')));
        setVolumeItemId(piece?.volumeItemId ?? null);
      } else {
        setRooms(await db.listRooms(b.workspaceId));
      }
    }
  }, [db, id, reloadItems]);
  useEffect(() => { void load(true); }, [load]);

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    const d = pending.current;
    if (!d) return;
    pending.current = null;
    try {
      await db.updateBox(id, { name: d.name, spot: d.spot, notes: d.notes });
      if (live.current && !pending.current) setSaveState('saved');
    } catch (e) {
      toast(t('error.generic', { msg: (e as Error).message }));
    }
  }, [db, id, toast, t]);
  // Leaving the screen, hiding the app or closing the tab saves at once.
  useEffect(() => {
    live.current = true;
    const onHide = () => void flush();
    window.addEventListener('pagehide', onHide);
    const onVis = () => { if (document.visibilityState === 'hidden') void flush(); };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      live.current = false;
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onVis);
      void flush();
    };
  }, [flush]);

  if (box === undefined) return null;
  if (box === null || box.workspaceId !== workspace?.id) {
    return <Page title={t('label.notMine')} back={() => navigate('/')}><p className="py-6">{t('label.notMine')}</p></Page>;
  }

  const edit = (patch: Partial<Draft>) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    pending.current = next;
    setSaveState('saving');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 500);
  };
  const toggle = async (field: 'isFragile' | 'openFirst') => {
    await db.updateBox(id, { [field]: !box[field] });
    await load();
  };
  // Usability item 6: in-app text sheets instead of the browser's prompt().
  const renameRoom = (roomId: string) => setRoomSheet({ kind: 'rename', roomId, current: rooms.find((r) => r.id === roomId)?.name ?? '' });
  const putInRoom = async (roomId: string | null) => {
    if (box.jobId) await db.setPieceRoom(id, roomId); else await db.updateBox(id, { roomId });
    await load();
  };
  const putInNewRoom = async (name: string) => {
    const same = rooms.find((r) => r.name.trim().toLowerCase() === name.trim().toLowerCase());
    // A job box only uses its own job's rooms (rooms.job_id).
    const roomId = same?.id ?? (box.jobId ? await db.createJobRoom(box.jobId, name) : await db.createRoom(box.workspaceId, name)).id;
    await putInRoom(roomId);
  };
  const saveRoomSheet = async (name: string) => {
    const s = roomSheet;
    setRoomSheet(null);
    if (!s) return;
    if (s.kind === 'new') await putInNewRoom(name);
    else if (name !== s.current) { await db.renameRoom(s.roomId, name); await load(); }
  };
  const setRoom = async (value: string) => {
    if (value === '__new') { setRoomSheet({ kind: 'new' }); return; }
    await putInRoom(value || null);
  };
  const jobWhat = box.jobId && box.jobSeq != null ? t(box.isPiece ? 'rm.piece.n' : 'rm.box.n', { n: box.jobSeq }) : null;
  const shownNumber = box.jobSeq ?? box.number;
  const backTo = box.jobId ? `/job/${box.jobId}` : '/';
  const volumeName = (v: VolumeItem) => (lang === 'bn' ? v.nameBn ?? v.nameEn : v.nameEn ?? v.nameBn) ?? '';
  const addItem = async () => {
    if (!newItem.trim()) return;
    // Usability item 5: a seller gives how many and the price when adding; the stock is recorded as a restock.
    const qty = workspace?.type === 'seller' ? toInt(newQty) : null;
    const price = workspace?.type === 'seller' ? toMinor(newPrice) : null;
    if (Number.isNaN(qty) || (qty != null && qty < 0) || Number.isNaN(price)) { toast(t('item.addInvalid')); return; }
    try {
      const it = await db.addItem({ workspaceId: box.workspaceId, locationId: id, name: newItem, ...(price != null ? { salePriceMinor: price } : {}) });
      if (qty) await db.recordStock(it.id, 'restock', qty);
      setNewItem('');
      setNewQty('1');
      setNewPrice('');
      await reloadItems();
    } catch (e) {
      if (e instanceof WorkerError && e.reason) showUpgrade(e.reason);
      else throw e;
    }
  };
  const removeItem = async (itemId: string) => {
    // Usability item 6: no question first; an Undo message instead (the bin keeps it 30 days).
    const name = items.find((x) => x.id === itemId)?.name ?? '';
    await db.deleteItem(itemId);
    await reloadItems();
    toast(t('item.binned', { name }), { label: t('stock.undo'), run: async () => { await db.restoreItem(itemId); await reloadItems(); } });
  };
  // Destructive action: no confirm dialog; a 5 s Undo toast instead (DESIGN_SYSTEM §5). The bin keeps it 30 days.
  const remove = async () => {
    try {
      await flush();
      await db.deleteBox(id);
      navigate(backTo, true);
      if (jobWhat) {
        toast(t('rm.piece.binned', { what: jobWhat }), {
          label: t('stock.undo'),
          run: async () => {
            await db.restoreBox(id);
            window.dispatchEvent(new Event('boxtap:boxes-changed'));
            toast(t('rm.piece.restored', { what: jobWhat }));
          },
        });
        return;
      }
      toast(t('box.binned', { n: box.number }), {
        label: t('stock.undo'),
        run: async () => {
          await db.restoreBox(id);
          window.dispatchEvent(new Event('boxtap:boxes-changed'));
          toast(t('box.restored', { n: box.number }));
        },
      });
    } catch (e) {
      // A box in a job with a signed report can't be binned (database trigger): say why.
      toast(/job_signed_archive_only/.test((e as Error).message) ? t('rm.piece.signedNoBin') : t('error.generic', { msg: (e as Error).message }));
    }
  };

  const isSeller = workspace?.type === 'seller';
  const isHome = workspace?.type === 'home';
  const shownSizes = workspace?.country === 'AU' ? sizes.filter((v) => !isBdOnly(v) || v.id === volumeItemId) : sizes;
  const typePicker = box.jobId && (
    <Field label={t(box.isPiece ? 'rm.piece.type' : 'rm.box.size')}>
      <select className={inputClass} value={volumeItemId ?? ''} onChange={async (e) => { const v = e.target.value || null; await db.setPieceVolumeItem(id, v); setVolumeItemId(v); }}>
        {box.isPiece && <option value="">{t('rm.piece.typeNone')}</option>}
        {shownSizes.map((v) => <option key={v.id} value={v.id}>{volumeName(v)}</option>)}
      </select>
    </Field>
  );
  const presetNames = PRESET_ROOMS.map((k) => t(k)).filter((n) => !rooms.some((r) => r.name.trim().toLowerCase() === n.toLowerCase()));
  const chipClass = (on: boolean) => `inline-flex min-h-11 items-center rounded-full border px-4 text-subhead ${on ? 'border-accent bg-accent-fill text-on-accent' : 'border-separator bg-surface text-text'}`;

  const toggleClass = (on: boolean) => `inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-subhead ${on ? 'border-accent bg-accent-fill text-on-accent' : 'border-separator bg-surface text-text'}`;

  return (
    <Page title={draft.name || jobWhat || t('box.title', { n: box.number })} back={() => navigate(backTo)}
      lead={box.isPiece ? <Icon as={Sofa} size={28} className="text-accent" /> : <LabelTag n={num(shownNumber)} />}>
      <p className="px-1 pt-2 text-footnote text-text-2" data-testid="box-context">
        {jobWhat && job ? t('rm.box.inJob', { what: jobWhat, job: showJobNumber(job.number, num), name: job.customerLabelName }) : t('box.title', { n: box.number })} · {t('box.label')} <span className="font-mono" data-testid="label-code">{box.labelCode}</span>
      </p>

      {isHome && !box.jobId && (
        <fieldset className="mt-3" data-testid="room-chips">
          <legend className="px-1 pb-1.5 text-footnote text-text-2">{t('box.whichRoom')}</legend>
          <div className="flex flex-wrap gap-2">
            {rooms.map((r) => (
              <button key={r.id} type="button" aria-pressed={box.roomId === r.id} className={chipClass(box.roomId === r.id)}
                onClick={() => void putInRoom(box.roomId === r.id ? null : r.id)}>{r.name}</button>
            ))}
            {presetNames.map((n) => (
              <button key={n} type="button" aria-pressed={false} className={chipClass(false)} onClick={() => void putInNewRoom(n)}>{n}</button>
            ))}
            <button type="button" className={chipClass(false)} onClick={() => setRoomSheet({ kind: 'new' })}>{t('box.otherRoom')}</button>
          </div>
        </fieldset>
      )}

      {!isSeller && (
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" aria-pressed={box.isFragile} className={toggleClass(box.isFragile)} onClick={() => void toggle('isFragile')}>
          <Icon as={TriangleAlert} size={18} />{t('box.fragile')}
        </button>
        <button type="button" aria-pressed={box.openFirst} className={toggleClass(box.openFirst)} onClick={() => void toggle('openFirst')}>
          <Icon as={PackageOpen} size={18} />{t('box.openFirst')}
        </button>
      </div>
      )}

      {box.isPiece && typePicker && <div className="mt-4 rounded-md bg-surface px-4 py-1">{typePicker}</div>}

      {!box.isPiece && <section className="mt-6">
        <h2 className="px-4 pb-1.5 text-footnote text-text-2">{t('box.items')}</h2>
        {workspace?.type === 'seller' ? (
          <>
            <SellerItems box={box} items={items} thumbs={thumbs} reload={reloadItems} />
            <Button variant="secondary" className="mt-2 w-full" onClick={() => navigate(`/catalogue?box=${box.id}`)}>{t('cat.shareBox')}</Button>
          </>
        ) : (
          items.length > 0 && (
            <ul className="group-list overflow-hidden rounded-md bg-surface" aria-label="items">
              {items.map((it) => (
                <li key={it.id} className="flex min-h-11 items-center gap-3 px-4 py-1.5">
                  <ItemThumbButton workspaceId={box.workspaceId} itemId={it.id} itemName={it.name} thumb={thumbs[it.id]} onChanged={() => void reloadItems()} />
                  <button type="button" className="min-h-11 flex-1 text-left text-body" onClick={() => navigate(`/item/${it.id}`)}>{it.name}</button>
                  <IconButton icon={X} label={`${t('box.removeItem')} ${it.name}`} className="text-text-2" onClick={() => void removeItem(it.id)} />
                </li>
              ))}
            </ul>
          )
        )}
        {isSeller ? (
          <form className="mt-3 rounded-md bg-surface px-4 py-2" onSubmit={(e) => { e.preventDefault(); void addItem(); }} aria-label={t('box.addItem')}>
            <Field label={t('item.newName')}>
              <input className={inputClass} value={newItem} maxLength={120} onChange={(e) => setNewItem(e.target.value)} placeholder={t('box.itemPlaceholder')} />
            </Field>
            <div className="flex gap-2">
              <div className="w-28 shrink-0"><Field label={t('item.howMany')}>
                <input className={inputClass} inputMode="numeric" value={newQty} onChange={(e) => setNewQty(e.target.value)} />
              </Field></div>
              <div className="min-w-0 flex-1"><Field label={t(workspace?.currency === 'BDT' ? 'item.price' : 'item.priceAud')}>
                <input className={inputClass} inputMode="decimal" value={newPrice} onChange={(e) => setNewPrice(e.target.value)} />
              </Field></div>
            </div>
            <Button type="submit" className="mt-2 w-full" disabled={!newItem.trim()}>{t('box.addItem')}</Button>
          </form>
        ) : (
          <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); void addItem(); }}>
            <input className={`${inputClass} min-w-0`} value={newItem} maxLength={120} onChange={(e) => setNewItem(e.target.value)}
              placeholder={t('box.itemPlaceholder')} aria-label={t('box.addItem')} />
            <Button type="submit" variant="secondary" className="shrink-0 whitespace-nowrap">{t('box.addItem')}</Button>
          </form>
        )}
      </section>}

      <PhotoStrip workspaceId={box.workspaceId} parent={{ locationId: box.id }} />

      <section className="mt-6">
        <h2 className="px-4 pb-1.5 text-footnote text-text-2">{t('box.details')}</h2>
        <div className="rounded-md bg-surface px-4 py-1">
          <Field label={t('box.name')}>
            <input className={inputClass} value={draft.name} maxLength={80} onChange={(e) => edit({ name: e.target.value })} />
          </Field>
          {!box.isPiece && typePicker}
          {!isSeller && <Field label={t((box.jobId ? 'rm.box.room' : 'box.room') as Key)}>
            <select className={inputClass} value={box.roomId ?? ''} onChange={(e) => void setRoom(e.target.value)}>
              <option value="">{t('box.noRoom')}</option>
              {rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              <option value="__new">{t('box.newRoom')}</option>
            </select>
            {box.roomId && (
              <Button variant="ghost" className="mt-1 px-0" onClick={() => renameRoom(box.roomId!)}>{t('room.rename')}</Button>
            )}
          </Field>}
          <Field label={t(isSeller ? 'box.spotSeller' : 'box.spot')}>
            <input className={inputClass} value={draft.spot} maxLength={80} onChange={(e) => edit({ spot: e.target.value })} />
          </Field>
          <Field label={t('box.notes')}>
            <textarea className={`${inputClass} py-2`} rows={3} value={draft.notes} maxLength={2000} onChange={(e) => edit({ notes: e.target.value })} />
          </Field>
        </div>
        <p role="status" aria-live="polite" data-testid="autosave" className="min-h-[1.125rem] px-4 pt-1.5 text-footnote text-text-2">
          {saveState === 'saving' ? t('box.saving') : saveState === 'saved' ? t('box.saved') : ''}
        </p>
      </section>

      {workspace?.type === 'home' && (
        <fieldset className="mt-4">
          <legend className="px-4 pb-1.5 text-footnote text-text-2">{t('move.title')}</legend>
          <div className="flex gap-1 rounded-md bg-surface-2 p-1">
            {(['packed', 'moved', 'unpacked'] as const).map((s) => (
              <button key={s} type="button" aria-pressed={box.moveStatus === s}
                className={`min-h-11 flex-1 rounded-md px-2 text-subhead ${box.moveStatus === s ? 'bg-surface font-semibold text-text shadow-sm' : 'text-text'}`}
                onClick={async () => { await db.updateBox(id, { moveStatus: box.moveStatus === s ? null : s }); await load(); }}>
                {t(`move.${s}`)}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      {!box.jobId && (
        <Button variant="secondary" className="mt-6 w-full" onClick={() => { void flush(); navigate(`/labels?box=${box.id}`); }}>
          <span className="inline-flex items-center gap-2"><Icon as={Printer} size={20} />{t('labels.printOne')}</span>
        </Button>
      )}

      {roomSheet && (
        <TextSheet title={t(roomSheet.kind === 'new' ? 'box.newRoomName' : 'room.renamePrompt')} label={t('box.newRoomName')}
          initial={roomSheet.kind === 'rename' ? roomSheet.current : ''} saveLabel={t('common.save')} cancelLabel={t('common.cancel')}
          onSave={(n) => void saveRoomSheet(n)} onClose={() => setRoomSheet(null)} />
      )}

      <div className="mt-10 text-center">
        <Button variant="danger" onClick={remove}>{t(box.jobId ? 'rm.piece.delete' : 'box.delete')}</Button>
      </div>
    </Page>
  );
}
