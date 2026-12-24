import { useState } from 'react';
import { BellRing, Pencil, Ruler, Trash2 } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, DEFAULT_BODY, saveSettings } from '../lib/db';
import { useSettings } from '../lib/hooks';
import { FIT_KINDS, fitOf, inches, lengthNote, LIMITS, PLAIN, shoeSizes, WANTED, wantedRange, type BodyKey, type FitKind } from '../lib/fit';
import { num } from '../lib/format';
import type { Body, Category, FitPref, Photo, Settings } from '../lib/types';
import { closeSheet, notify, openSheet } from '../ui/nav';
import { Card, Chips, Field, Page, Section, Segments, Stepper, Switch } from '../ui/bits';

const PREFS: { value: FitPref; label: string }[] = [{ value: 'slim', label: 'Slim' }, { value: 'regular', label: 'Regular' }, { value: 'oversized', label: 'Oversized' }];
const untouched = (b: Body) => JSON.stringify(b) === JSON.stringify(DEFAULT_BODY[b.kind]);

/** The measurements that decide a fit, used at first start and from the fit page. */
export function BodyProfile({ settings, alerts }: { settings: Settings; alerts?: boolean }) {
  const { body } = settings, other = (k: BodyKey, n: number) => (k === 'foot' ? `US ${body.kind === 'girl' ? shoeSizes(n).usWomen : shoeSizes(n).usMen}, EU ${shoeSizes(n).eu}` : inches(n));
  return (
    <div className="stack">
      <Segments label="Sizes" value={body.kind} options={[{ value: 'boy', label: "Men's sizes" }, { value: 'girl', label: "Women's sizes" }]} onPick={(kind) => {
        // Swap to the other averages only while nothing has been measured yet.
        if (kind !== body.kind) void saveSettings({ body: untouched(body) ? DEFAULT_BODY[kind] : { ...body, kind } });
      }} />
      <div className="bp-grid">{(['chest', 'waist', 'inseam', 'foot'] as BodyKey[]).map((k) => { const { min, max, step, label, unit, how } = LIMITS[k]; return <Stepper key={k} {...{ min, max, step, label, unit, how }} alt={other(k, body[k])} value={body[k]} onChange={(n) => void saveSettings({ body: { ...body, [k]: n } })} />; })}</div>
      <p className="lab">How you like clothes to fit</p>
      <Segments label="Preferred fit" value={settings.fitPref} options={PREFS} onPick={(fitPref) => void saveSettings({ fitPref })} />
      {alerts && <section className="card row"><BellRing size={20} className="gold-t" /><div className="grow"><Switch label="Outfit alert" hint="Tells you when a buy completes an outfit." on={settings.outfitAlert} onChange={(outfitAlert) => void saveSettings({ outfitAlert })} /></div></section>}
    </div>
  );
}
function BodySheet() {
  const s = useSettings();
  return s ? <div className="stack"><BodyProfile settings={s} /><p className="muted fine mid">Saved as you change it, only on this phone.</p><button className="btn main" onClick={() => closeSheet()}>Done</button></div> : null;
}
const editBody = () => openSheet('My measurements', <BodySheet />);

const KIND_LABEL: Record<FitKind, string> = { top: 'Top', outer: 'Jacket', dress: 'Dress', bottom: 'Bottom', shoes: 'Shoes' };
/** One or two flat measurements in, a plain answer out. Works offline. */
export function FitCheck({ start = 'top' }: { start?: FitKind }) {
  const settings = useSettings();
  const [kind, setKind] = useState<FitKind>(start);
  const [m, setM] = useState<Partial<Record<FitKind | 'inseam', string>>>({});
  if (!settings) return null;
  const { body, fitPref } = settings, raw = m[kind] ?? '', n = num(raw), [lo, hi] = kind === 'shoes' ? [15, 36] : kind === 'bottom' ? [20, 90] : [25, 110];
  const ok = n !== null && n >= lo && n <= hi ? n : null, res = ok === null ? null : fitOf(body, kind, ok), [from, to] = wantedRange(body, kind, fitPref), long = num(m.inseam ?? '') ?? 0;
  const bad = res?.name === 'Too small' || res?.name === 'Too big', mine = !!res && (kind === 'shoes' ? !bad : WANTED[fitPref].includes(res.name)), shoe = shoeSizes(body.foot);
  return (
    <div className="stack">
      <Chips label="Type of piece" value={kind} options={FIT_KINDS.map((k) => ({ value: k, label: KIND_LABEL[k] }))} onPick={setKind} />
      <p className="look"><Ruler size={18} /><span>Look for <b className="num">{from} to {to} cm</b>{kind === 'shoes' ? ' inside.' : ` for your ${fitPref} fit.`}</span></p>
      <Field key={kind} label={kind === 'bottom' ? 'Waistband laid flat (cm)' : kind === 'shoes' ? 'Insole length (cm)' : 'Armpit to armpit laid flat (cm)'} inputMode="decimal" value={raw} onText={(v) => setM({ ...m, [kind]: v })} error={raw.trim() && ok === null ? `Enter centimetres between ${lo} and ${hi}.` : undefined} placeholder={String(Math.round((from + to) / 2))} hint="Measure the piece, not yourself." />
      {kind === 'bottom' && <Field label="Inseam (cm, optional)" inputMode="decimal" value={m.inseam ?? ''} onText={(v) => setM({ ...m, inseam: v })} placeholder={String(body.inseam)} hint="Crotch to hem." />}
      <div aria-live="polite">{res && <div className={`fitres ${bad ? 'f-no' : mine ? '' : 'f-so'}`}><b>{PLAIN[res.name]}</b><p className="num">{res.ease < 0 ? `${-res.ease} cm too small` : `${res.ease} cm of room`}{kind === 'shoes' ? '' : kind === 'bottom' ? ' at the waist' : ' at the chest'}</p><p>{res.advice}</p>
        {kind === 'bottom' && long >= 10 && long <= 120 && <p>{lengthNote(body, long)}</p>}
        {kind !== 'shoes' && !bad && <p className="muted">{mine ? `Matches your ${fitPref} fit.` : `Not your usual ${fitPref} fit.`}</p>}</div>}</div>
      {kind === 'shoes' && <p className="muted">Your size: US {body.kind === 'girl' ? `women ${shoe.usWomen}` : `men ${shoe.usMen}`}, UK {shoe.uk}, EU {shoe.eu}. Brands differ by about half a size.</p>}
      {untouched(body) && <p className="note small">This uses average measurements, not yours. <button type="button" className="link" onClick={editBody}>Set my measurements</button></p>}
    </div>
  );
}
const kindOf = (cat: Category): FitKind => (cat === 'footwear' ? 'shoes' : cat === 'accessory' ? 'top' : cat);
export const openFit = (cat: Category) => openSheet('Will it fit?', <FitCheck start={kindOf(cat)} />);

/** Photos saved in the old fitting room that belong to no find. Kept until the user removes them. */
function OldPhotos() {
  const list = useLiveQuery(() => db.photos.where('buyId').equals('').toArray());
  const drop = (p: Photo) => void db.photos.delete(p.id).then(() => notify('Photo removed', { label: 'Undo', run: () => void db.photos.put(p) }));
  return list?.length ? <Section title="Saved photos"><ul className="oldp">{list.map((p) => <li key={p.id}><img src={p.data} alt={p.name} /><span className="clip">{p.name}</span><button className="icon-btn" aria-label={`Remove ${p.name}`} onClick={() => drop(p)}><Trash2 size={17} /></button></li>)}</ul></Section> : null;
}

export function Fit() {
  const settings = useSettings();
  if (!settings) return <Page title="Will it fit?">{null}</Page>;
  const { body } = settings, shoe = shoeSizes(body.foot);
  return (
    <Page title="Will it fit?">
      <div className="grid2">
        <Card title="Check a piece"><FitCheck /></Card>
        <div className="stack">
          <Card title="My measurements" side={<button className="link" onClick={editBody}><Pencil size={16} />Edit</button>}>
            <dl className="specs">{([['Chest', `${body.chest} cm`], ['Waist', `${body.waist} cm`], ['Inseam', `${body.inseam} cm`], ['Shoes', `EU ${shoe.eu}`]] as const).map(([k, v]) => <div key={k}><dt>{k}</dt><dd className="num">{v}</dd></div>)}</dl></Card>
          <Card title="How to measure"><ol className="steps"><li>Lay the piece flat and smooth it out.</li><li>Tops: measure straight across, armpit to armpit.</li><li>Bottoms: measure straight across the closed waistband.</li><li>Shoes: measure the insole from heel to toe.</li></ol><p className="muted">Do not trust the tag size. An old L can fit like an M.</p></Card>
          <OldPhotos />
        </div>
      </div>
    </Page>
  );
}
