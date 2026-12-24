import { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Camera, ImageUp, Sparkles, Trash2 } from 'lucide-react';
import { db } from '../lib/db';
import { uid } from '../lib/id';
import { num } from '../lib/format';
import { fileToCanvas } from '../lib/ocr';
import { cutPhoto, type Cut } from '../lib/cutout';
import { CATEGORIES, CATEGORY_LABEL, type Category, type Photo } from '../lib/types';
import { closeSheet, notify, openSheet } from './nav';
import { Chips, Field, Switch } from './bits';
import { Garment } from './Garment';
import { askOutline } from './ai';
import type { Outline } from '../lib/ai';

export const usePhotos = () => useLiveQuery(() => db.photos.orderBy('at').reverse().toArray());
/** Shows the piece's own photo when there is one. */
export function Thumb({ buyId, cat, small }: { buyId?: string; cat: Category; small?: boolean }) {
  const p = useLiveQuery(() => (buyId ? db.photos.where('buyId').equals(buyId).first() : undefined), [buyId]);
  return <span className={`thumb ${small ? 'sm' : ''}`}>{p ? <img src={p.data} alt="" /> : <Garment cat={cat} />}</span>;
}

/** What to measure for each kind of piece, with believable limits in centimetres. */
export const MEASURE: Record<Category, { across: string; min: number; max: number; eg: string; length?: string; lmin: number; lmax: number; leg: string }> = {
  top: { across: 'Armpit to armpit (cm)', min: 25, max: 100, eg: '54', length: 'Collar to hem (cm)', lmin: 25, lmax: 130, leg: '70' },
  outer: { across: 'Armpit to armpit (cm)', min: 25, max: 110, eg: '60', length: 'Collar to hem (cm)', lmin: 30, lmax: 150, leg: '68' },
  dress: { across: 'Armpit to armpit (cm)', min: 25, max: 90, eg: '46', length: 'Shoulder to hem (cm)', lmin: 50, lmax: 170, leg: '100' },
  bottom: { across: 'Waistband laid flat (cm)', min: 20, max: 90, eg: '42', length: 'Waistband to hem (cm)', lmin: 20, lmax: 130, leg: '100' },
  footwear: { across: 'Insole length (cm)', min: 12, max: 36, eg: '27', lmin: 0, lmax: 0, leg: '' },
  accessory: { across: 'Width (cm)', min: 3, max: 90, eg: '30', length: 'Height (cm)', lmin: 3, lmax: 130, leg: '30' },
};
const read = (s: string, lo: number, hi: number) => { const n = num(s); return n !== null && n >= lo && n <= hi ? n : null; };

function PhotoForm({ start, photo, buyId, name: n0 = '', cat: c0 = 'top', onDone }: { start?: Photo; photo?: HTMLCanvasElement; buyId?: string; name?: string; cat?: Category; onDone?: (p: Photo) => void }) {
  const [cat, setCat] = useState<Category>(start?.cat ?? c0);
  const [name, setName] = useState(start?.name ?? n0);
  const [across, setAcross] = useState(start ? String(start.across) : '');
  const [length, setLength] = useState(start?.length ? String(start.length) : '');
  const [src, setSrc] = useState<HTMLCanvasElement | null>(photo ?? null);
  const [edge, setEdge] = useState<Outline['parts'] | null>(null), [asking, setAsking] = useState(false);
  const live = useRef(src); live.current = src;
  const [remove, setRemove] = useState(true);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const take = useRef<HTMLInputElement>(null), pick = useRef<HTMLInputElement>(null);
  const cut: Cut | Photo | null = useMemo(() => (src ? cutPhoto(src, remove, edge ?? undefined) : start ?? null), [src, remove, edge, start]);
  const m = MEASURE[cat], a = read(across, m.min, m.max), l = m.length && length.trim() ? read(length, m.lmin, m.lmax) : 0;
  const load = async (f?: File) => { if (!f) return; try { const c = await fileToCanvas(f); setEdge(null); setSrc(c); } catch { notify('That photo could not be opened. Try another one.'); } };
  const byAI = async () => { if (!src || asking) return; const mine = src; setAsking(true); await askOutline(mine, (o) => { if (live.current !== mine) return; setEdge(o.parts); setRemove(true); if (o.cat) setCat(o.cat); }); setAsking(false); };
  const save = async () => {
    setTried(true);
    if (!cut || a === null || l === null || busy) return;
    setBusy(true);
    const { data, w, h, body, bodyAt, waist, waistAt } = cut;
    const p: Photo = { id: start?.id ?? uid(), buyId: start?.buyId ?? buyId ?? '', name: name.trim() || CATEGORY_LABEL[cat], cat, across: a, length: l, data, w, h, body, bodyAt, waist, waistAt, at: start?.at ?? Date.now() };
    try { await db.photos.put(p); closeSheet(() => { notify('Ready in the fitting room'); onDone?.(p); }); }
    catch { setBusy(false); notify('That did not save. Your phone may be out of space.'); }
  };
  return (
    <form className="stack" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <div className="shot">{cut ? <img src={cut.data} alt="Your piece" /> : <p className="muted">Lay the piece flat on a plain floor or bed in a different colour. Shoot from straight above, with the whole piece in view.</p>}</div>
      <div className="two"><button type="button" className="btn soft" onClick={() => take.current?.click()}><Camera size={18} />Take photo</button><button type="button" className="btn soft" onClick={() => pick.current?.click()}><ImageUp size={18} />Choose photo</button></div>
      <input ref={take} type="file" accept="image/*" capture="environment" hidden aria-label="Take a photo of the piece" onChange={(e) => { void load(e.target.files?.[0]); e.target.value = ''; }} />
      <input ref={pick} type="file" accept="image/*" hidden aria-label="Photo of the piece" onChange={(e) => { void load(e.target.files?.[0]); e.target.value = ''; }} />
      {tried && !cut && <p className="err">Add a photo of the piece.</p>}
      {src && <Switch label="Remove the background" hint={remove && cut && 'clean' in cut && !cut.clean ? 'The background is too close to the piece. Try a plainer surface, or cut it out with AI.' : 'Turn this off if parts of the piece disappear.'} on={remove} onChange={setRemove} />}
      {src && (edge ? <p className="muted">Cut out along the edge the AI found. <button type="button" className="link" onClick={() => setEdge(null)}>Undo AI cut</button></p> : <><button type="button" className="btn tint" disabled={asking} onClick={() => void byAI()}><Sparkles size={17} />{asking ? 'Finding the edge' : 'Cut out with AI (online)'}</button><p className="muted fine">For a piece on a hanger, a rack or a busy floor. This photo goes to Google with your own free key.</p></>)}
      <div><p className="lab">Type of piece</p><Chips label="Type of piece" value={cat} options={CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABEL[c] }))} onPick={setCat} /></div>
      <div className="two">
        <Field label={m.across} inputMode="decimal" value={across} onText={setAcross} placeholder={m.eg} error={a === null && (tried || across.trim()) ? `Enter ${m.min} to ${m.max}.` : undefined} />
        {m.length && <Field label={m.length} inputMode="decimal" value={length} onText={setLength} placeholder={m.leg} error={l === null ? `Enter ${m.lmin} to ${m.lmax}.` : undefined} />}
      </div>
      <p className="muted">Measure the piece, not the tag. These numbers set its real size on your avatar.</p>
      <Field label="Name (optional)" value={name} onText={setName} maxLength={60} placeholder="Blue flannel" />
      <button className="btn main" disabled={busy}>Save and try on</button>
      {start && <button type="button" className="btn quiet bad" onClick={() => void db.photos.delete(start.id).then(() => closeSheet(() => notify('Photo removed', { label: 'Undo', run: () => void db.photos.put(start) })))}><Trash2 size={18} />Remove this photo</button>}
    </form>
  );
}
export const openPhoto = (p: Parameters<typeof PhotoForm>[0] = {}) => openSheet(p.start ? 'Edit photo and size' : 'Add a photo to try on', <PhotoForm {...p} />);

/** Opens the photo that belongs to a saved piece, or starts a new one. */
export function PhotoButton({ buyId, name, cat }: { buyId: string; name: string; cat: Category }) {
  const [p, setP] = useState<Photo | undefined>();
  const live = useLiveQuery(() => db.photos.where('buyId').equals(buyId).first(), [buyId]);
  useEffect(() => setP(live), [live]);
  return <button type="button" className="item boxed" onClick={() => openPhoto(p ? { start: p } : { buyId, name, cat })}><Thumb buyId={buyId} cat={cat} small /><span className="grow"><b>{p ? 'Photo and measurements' : 'Add a photo'}</b><small>{p ? 'Shown on your avatar at true size' : 'Try it on your avatar in the fitting room'}</small></span></button>;
}
