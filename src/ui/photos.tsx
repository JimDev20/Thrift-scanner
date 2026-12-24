import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Camera, ImageUp, Trash2 } from 'lucide-react';
import { db } from '../lib/db';
import { uid } from '../lib/id';
import { fileToCanvas } from '../lib/ocr';
import type { Category, Photo } from '../lib/types';
import { notify } from './nav';
import { Garment } from './Garment';

const photoOf = (buyId?: string) => (buyId ? db.photos.where('buyId').equals(buyId).first() : undefined);
/** Shows the piece's own photo when there is one. */
export function Thumb({ buyId, cat, small }: { buyId?: string; cat: Category; small?: boolean }) {
  const p = useLiveQuery(() => photoOf(buyId), [buyId]);
  return <span className={`thumb ${small ? 'sm' : ''}`}>{p ? <img src={p.data} alt="" /> : <Garment cat={cat} />}</span>;
}

/** A plain photo of a find, made smaller and kept on the phone. */
export function PhotoButton({ buyId, name, cat }: { buyId: string; name: string; cat: Category }) {
  const p = useLiveQuery(() => photoOf(buyId), [buyId]), [busy, setBusy] = useState(false);
  const take = useRef<HTMLInputElement>(null), pick = useRef<HTMLInputElement>(null);
  const load = async (f?: File) => {
    if (!f || busy) return;
    setBusy(true);
    try {
      const src = await fileToCanvas(f), k = Math.min(1, 800 / Math.max(src.width, src.height)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(src.width * k)); c.height = Math.max(1, Math.round(src.height * k));
      c.getContext('2d')!.drawImage(src, 0, 0, c.width, c.height);
      const next: Photo = { id: p?.id ?? uid(), buyId, name, cat, at: Date.now(), data: c.toDataURL('image/jpeg', 0.8), w: c.width, h: c.height, body: 1, bodyAt: 0.5, waist: 1, waistAt: 0.5, across: 0, length: 0 };
      try { await db.photos.put(next); notify('Photo saved'); } catch { notify('That did not save. Your phone may be out of space.'); }
    } catch { notify('That photo could not be opened. Try another one.'); }
    setBusy(false);
  };
  const input = (e: React.ChangeEvent<HTMLInputElement>) => { const f = e.target.files?.[0]; e.target.value = ''; void load(f); };
  return (
    <div className="stack tight">
      {p && <div className="shot"><img src={p.data} alt={`Your ${name}`} /></div>}
      <div className="two"><button type="button" className="btn soft" disabled={busy} onClick={() => take.current?.click()}><Camera size={18} />{p ? 'Retake photo' : 'Take photo'}</button><button type="button" className="btn soft" disabled={busy} onClick={() => pick.current?.click()}><ImageUp size={18} />Choose photo</button></div>
      <input ref={take} type="file" accept="image/*" capture="environment" hidden aria-label="Take a photo of the piece" onChange={input} />
      <input ref={pick} type="file" accept="image/*" hidden aria-label="Photo of the piece" onChange={input} />
      {p && <button type="button" className="btn quiet bad" onClick={() => void db.photos.delete(p.id).then(() => notify('Photo removed', { label: 'Undo', run: () => void db.photos.put(p) }))}><Trash2 size={18} />Remove photo</button>}
    </div>
  );
}
