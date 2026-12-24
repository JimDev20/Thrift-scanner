import { useState } from 'react';
import { ChevronLeft, ChevronRight, Hourglass, Pencil, Shirt, MapPin, Plus, ShoppingBag, Trash2, TriangleAlert, Zap } from 'lucide-react';
import { EMPTY_DATA, useData } from '../lib/hooks';
import { dayView, pendingVisits, type OutfitView } from '../lib/metrics';
import { clock, dayKey, dayLabel, peso, pesoRange, plural, shiftDay, resale } from '../lib/format';
import { CATEGORY_LABEL, TIER_LABEL, type Buy } from '../lib/types';
import { db, moveBuy, saveOutfit } from '../lib/db';
import { parsePin } from '../lib/stores';
import { closeAll, closeSheet, goTab, notify, openSheet } from '../ui/nav';
import { Empty, Field, Section, TierTag } from '../ui/bits';
import { Thumb } from '../ui/photos';
import { editBuy, openSearch } from '../ui/items';
import { ShopForm } from '../ui/shops';
import { asPiece, setDay, setTry, setView, useDay } from '../ui/day';

/** Sends pieces to the fitting room and opens it. */
export const wear = (title: string, buys: Buy[]) => closeAll(() => { setTry({ title, pieces: buys.map(asPiece) }); goTab('fit'); });

export function DayNav() {
  const day = useDay(), today = dayKey();
  return (
    <div className="daynav">
      <button className="icon-btn" aria-label="Previous day" onClick={() => setDay(shiftDay(day, -1))}><ChevronLeft size={22} /></button>
      <label className="daypick"><span>{dayLabel(day, today)}</span><input type="date" aria-label="Choose a day" value={day} max={today} onChange={(e) => { if (e.target.value && e.target.value <= today) setDay(e.target.value); }} /></label>
      <button className="icon-btn" aria-label="Next day" disabled={day >= today} onClick={() => setDay(shiftDay(day, 1))}><ChevronRight size={22} /></button>
    </div>
  );
}

/** One card per piece: pick a saved shop, or paste a Google Maps link to add one. */
function PendingQueue() {
  const data = useData();
  const [pick, setPick] = useState<Record<string, string>>({});
  const [pins, setPins] = useState<Record<string, string>>({});
  if (!data) return null;
  const list = pendingVisits(data).flatMap((p) => p.buys).sort((a, b) => b.at - a.at);
  const chosen = list.filter((b) => data.stores.some((s) => s.id === pick[b.id]));
  const attach = async (items: Buy[]) => {
    try { for (const b of items) await moveBuy(b.id, pick[b.id]!); notify(`${plural(items.length, 'piece')} attached. Analytics are up to date.`); }
    catch { notify('That did not save. Please try again.'); }
  };
  const viaPin = (b: Buy) => openSheet('Add shop', <ShopForm startPin={pins[b.id] ?? ''} onSaved={(s) => void moveBuy(b.id, s.id).then(() => closeSheet(() => notify(`Attached to ${s.name}`)))} />);
  if (!list.length) return <Empty icon={<Hourglass size={36} />} title="Nothing is pending" text="Every find has a shop. Pieces you save without one wait here."><button className="btn soft" onClick={() => closeSheet()}>Back</button></Empty>;
  return (
    <div className="stack">
      <div className="pend-h"><p className="muted">Items bought offline without a GPS or store match. Attach a store to sync them into your analytics.</p><span className="warn small"><Hourglass size={13} />{plural(list.length, 'Item')} Need Store Pin</span></div>
      <p className="warn"><Zap size={16} fill="currentColor" />{plural(list.length, 'Pending Buy')} • Ready to anchor to map</p>
      <div className="cards2">{list.map((b) => {
        const pin = pins[b.id] ?? '';
        return (
          <article className="card pend" key={b.id}><Thumb buyId={b.id} cat={b.category} /><div className="grow stack">
            <div><h3>{b.brandName} {b.edition} ({TIER_LABEL[b.tier]})</h3><p className="muted"><b className="gold-t">{peso(b.paid)}</b> • Est. Resale: {resale(b)}</p><p className="muted">{dayLabel(b.day)}, {clock(b.at)}</p></div>
            <p className="warn small"><TriangleAlert size={13} />Store: Unassigned</p>
            {data.stores.length > 0 && <select className="slim" aria-label={`Shop for ${b.brandName}`} value={pick[b.id] ?? ''} onChange={(e) => setPick({ ...pick, [b.id]: e.target.value })}><option value="">Select from {plural(data.stores.length, 'Saved Shop')}</option>{data.stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>}
            {pick[b.id] ? <button className="btn tint" onClick={() => void attach([b])}><MapPin size={15} fill="currentColor" />Pin to {data.stores.find((s) => s.id === pick[b.id])?.name}</button>
              : <><input className="slim" aria-label={`Google Maps link for ${b.brandName}`} value={pin} onChange={(e) => setPins({ ...pins, [b.id]: e.target.value })} placeholder="Paste Google Maps link / coordinates" autoComplete="off" /><button className="btn tint" onClick={() => viaPin(b)}><MapPin size={15} fill="currentColor" />{parsePin(pin) ? 'Add Store at This Pin' : 'Attach New Store / Pin on Map'}</button></>}
          </div></article>
        );
      })}</div>
      <div className="sticky-act two"><button className="btn main" disabled={!chosen.length} onClick={() => void attach(chosen)}>Reconcile & Update All Analytics</button><button className="btn line" onClick={() => closeAll(() => { setView('map'); goTab('analytics'); })}>View Offline Map</button></div>
    </div>
  );
}
export const openPending = () => openSheet('Pending Pins Queue', <PendingQueue />, true);
export function PendingBanner() {
  const n = pendingVisits(useData() ?? EMPTY_DATA).reduce((t, p) => t + p.buys.length, 0);
  return n ? <button className="warn tap" onClick={openPending}><Hourglass size={15} /><span className="grow">{plural(n, 'find')} {n === 1 ? 'needs' : 'need'} a shop</span><ChevronRight size={16} /></button> : null;
}

function OutfitForm({ day, buys, view }: { day: string; buys: Buy[]; view?: OutfitView }) {
  const [name, setName] = useState(view?.confirmed ? view.name : '');
  const [ids, setIds] = useState<string[]>(view?.buys.map((b) => b.id) ?? []);
  const toggle = (id: string) => setIds((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]));
  return (
    <div className="stack">
      <Field label="Outfit name" value={name} onText={setName} maxLength={60} placeholder="Weekend fit" />
      <fieldset className="eds"><legend>Pieces from this day</legend>{buys.map((b) => (
        <label className="ed" key={b.id}><input type="checkbox" checked={ids.includes(b.id)} onChange={() => toggle(b.id)} /><span className="grow"><b>{b.brandName}</b><small>{CATEGORY_LABEL[b.category]}</small></span><TierTag tier={b.tier} /></label>))}</fieldset>
      <button className="btn main" disabled={ids.length < 2} onClick={() => void saveOutfit(day, name, ids, view?.confirmed ? view.id : undefined).then(() => closeSheet(() => notify('Outfit saved')))}>{ids.length < 2 ? 'Pick at least 2 pieces' : 'Save outfit'}</button>
      {view?.confirmed && <button className="btn quiet bad" onClick={() => void db.outfits.delete(view.id).then(() => closeSheet(() => notify('Outfit removed. The pieces are still in your collection.')))}><Trash2 size={18} />Remove outfit</button>}
    </div>
  );
}

function Daily() {
  const data = useData(), day = useDay(), today = dayKey();
  if (!data) return null;
  const v = dayView(data, day), last = data.buys.reduce((m, b) => (b.day < day && b.day > m ? b.day : m), '');
  const shopOf = (b: Buy) => v.sessions.find((s) => s.visit.id === b.visitId)?.store?.name ?? 'Shop pending';
  return (
    <div className="stack">
      <DayNav />
      {!v.count && <Empty icon={<ShoppingBag size={36} />} title={day === today ? 'No finds yet today' : 'Nothing saved this day'} text="Scan a tag and tap Sure Buy. Your pieces, spending and outfits add up here.">
        <div className="row wrap center"><button className="btn main" onClick={() => goTab('scan')}>Scan a tag</button>{last && <button className="btn soft" onClick={() => setDay(last)}>Go to {dayLabel(last, today)}</button>}</div></Empty>}
      {v.count > 0 && <p className="tally wide num">{plural(v.count, 'piece')}, paid {peso(v.paid)}, est. resale {pesoRange(v.low, v.high)}</p>}
      {v.count > 0 && <div className="grid2">
        <Section title="Pieces" side={day === today ? <button className="link" onClick={() => openSearch()}><Plus size={16} />Add</button> : undefined}><ul className="stack tight">{v.buys.map((b) => (
          <li key={b.id} className="duo"><button className="card row pc" onClick={() => editBuy(b)}><Thumb buyId={b.id} cat={b.category} small /><span className="grow"><b>{b.brandName}</b><small>{[CATEGORY_LABEL[b.category], b.size && `Size ${b.size}`, shopOf(b)].filter(Boolean).join(' • ')}</small><small className="num">Paid {peso(b.paid)}, resale {resale(b)}</small></span><TierTag tier={b.tier} /></button><button className="sq" aria-label={`Try on ${b.brandName} ${CATEGORY_LABEL[b.category].toLowerCase()}`} onClick={() => wear(b.brandName, [b])}><Shirt size={18} /></button></li>))}</ul></Section>
        <Section title="Outfits" side={v.count > 1 ? <button className="link" onClick={() => openSheet('New outfit', <OutfitForm day={day} buys={v.buys} />)}><Plus size={16} />Build</button> : undefined}>
          {v.outfits.length ? <ul className="stack tight">{v.outfits.map((o) => (
            <li key={o.id} className="duo"><button className="card row pc" onClick={() => wear(o.name, o.buys)}><Shirt size={20} className="gold-t" /><span className="grow"><b>{o.name}</b><small>{o.buys.map((b) => b.brandName).join(', ')}</small><small className="gold-t">Tap to try on</small></span>{!o.confirmed && <span className="muted">Suggested</span>}</button><button className="sq" aria-label={`${o.confirmed ? 'Change' : 'Name'} ${o.name}`} onClick={() => openSheet(o.confirmed ? 'Edit outfit' : 'Save this outfit', <OutfitForm day={day} buys={v.buys} view={o} />)}><Pencil size={17} /></button></li>))}</ul>
            : <p className="muted">A top and a bottom from the same day make an outfit. You can also build your own set.</p>}</Section>
      </div>}
      <PendingBanner />
    </div>
  );
}
export const openDaily = () => openSheet('Daily Collection', <Daily />, true);
