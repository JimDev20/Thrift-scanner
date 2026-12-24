import { useState } from 'react';
import { Hourglass, LocateFixed, MapPin, Plus, Search, TriangleAlert } from 'lucide-react';
import { useActive, useData } from '../lib/hooks';
import { clock, dayKey, plural } from '../lib/format';
import { outfitsFor } from '../lib/metrics';
import { addBuy, deleteStore, moveBuy, saveStore, setVisitStore, startVisit, getSettings, db, type NewBuy } from '../lib/db';
import { isShortLink, mapsSearch, parsePin, resolveStore, type Candidate, type Resolution } from '../lib/stores';
import { getFix } from '../lib/platform';
import { closeAll, closeSheet, notify, openSheet } from './nav';
import { Field } from './bits';
import type { Store } from '../lib/types';

const REASON: Record<Extract<Resolution, { kind: 'ask' }>['reason'] | 'choose', string> = {
  'no-fix': 'Location is off or not available. Pick the shop yourself.',
  'weak-signal': 'The signal is too weak indoors to be sure. Pick the shop yourself.',
  tie: 'Two or more shops are very close together. Which one is it?',
  'none-near': 'No saved shop is near you. Pick one or add this shop.',
  choose: 'Finds you save from now on will join this shop.',
};
const metres = (m: number) => (m < 950 ? `${Math.max(1, Math.round(m))} m away` : `${(m / 1000).toFixed(m < 9500 ? 1 : 0)} km away`);

export function ShopForm({ shop, onSaved, startName = '', startPin = '' }: { shop?: Store; onSaved: (s: Store) => void; startName?: string; startPin?: string }) {
  const [name, setName] = useState(shop?.name ?? startName);
  const [area, setArea] = useState(shop?.area ?? '');
  const [pin, setPin] = useState(shop?.lat != null ? `${shop.lat}, ${shop.lng}` : startPin);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const at = parsePin(pin);
  const pinError = !pin.trim() || at ? undefined : isShortLink(pin)
    ? 'Short links hide the location. Open the link in your browser, then copy the long address, or copy the two numbers shown when you hold the pin.'
    : 'No location found in this text. Paste two numbers like 14.5995, 120.9842 or a full Google Maps link.';
  const locate = async () => {
    setLocating(true);
    const f = await getFix();
    setLocating(false);
    if (!f) return notify('Could not get your location. You can add the pin later.');
    setPin(`${f.lat.toFixed(6)}, ${f.lng.toFixed(6)}`);
    if (f.accuracy > 60) notify(`Rough location, within ${Math.round(f.accuracy)} m. Check it outside if you can.`);
  };
  const save = async () => {
    setTried(true);
    if (!name.trim() || pinError || busy) return;
    setBusy(true);
    try {
      onSaved(await saveStore({ ...(shop ? { id: shop.id } : {}), name, area, lat: at?.lat ?? null, lng: at?.lng ?? null, mapsUrl: /^https?:/.test(pin.trim()) ? pin.trim() : '' }));
    } catch { setBusy(false); notify('Could not save the shop. Please try again.'); }
  };
  return (
    <form className="stack" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <Field label="Shop name" value={name} onText={setName} maxLength={80} placeholder="Stall or shop name" error={tried && !name.trim() ? 'Enter a name so you can find this shop again.' : undefined} />
      <Field label="Area or stall (optional)" value={area} onText={setArea} maxLength={80} placeholder="2nd floor, near the stairs" />
      <Field label="Map pin (optional)" value={pin} onText={setPin} placeholder="Paste a Google Maps link or numbers" error={pinError} hint={at ? 'Pin found. It is saved for offline use.' : 'You can add this later when you have signal.'} />
      <div className="row wrap">
        <button type="button" className="btn soft" onClick={() => void locate()} disabled={locating}><LocateFixed size={18} />{locating ? 'Finding you' : 'Use my location'}</button>
        <a className="btn soft" href={mapsSearch([name, area].filter((x) => x.trim()).join(' ') || 'ukay-ukay')} target="_blank" rel="noopener noreferrer"><MapPin size={18} />Find on Google Maps</a>
      </div>
      <button className="btn main" disabled={busy}>{shop ? 'Save changes' : 'Add shop'}</button>
    </form>
  );
}

/** Ranked shops, quick add and "save for later". Never blocks the buy: that is already stored. */
export function StorePicker({ candidates, reason, accuracy, onPick, allowPending }: {
  candidates?: Candidate[]; reason: keyof typeof REASON; accuracy?: number | undefined; onPick: (s: Store | null) => Promise<void> | void; allowPending: boolean;
}) {
  const data = useData(), active = useActive();
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  if (!data) return null;
  const dist = new Map(candidates?.map((c, i) => [c.store.id, { i, m: c.meters }]));
  const recent = [...data.visits].sort((a, b) => b.end - a.end).map((v) => v.storeId);
  const rank = (s: Store) => dist.get(s.id)?.i ?? (recent.includes(s.id) ? recent.indexOf(s.id) : 1e6);
  const visits = (s: Store) => data.visits.filter((v) => v.storeId === s.id).length;
  const most = Math.max(0, ...data.stores.map(visits));
  const here = active?.store ?? null;
  const all = [...data.stores].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
  const want = q.trim().toLowerCase();
  const list = all.filter((s) => (want ? `${s.name} ${s.area}`.toLowerCase().includes(want) : s.id !== here?.id));
  const pick = async (s: Store | null) => { if (busy) return; setBusy(true); try { await onPick(s); } catch { setBusy(false); notify('That did not save. Please try again.'); } };
  return (
    <div className="stack">
      <p className="muted">{all.length || reason === 'choose' ? REASON[reason] : 'Add the shop you are in, so your finds build its history.'}{accuracy ? ` Signal: within ${Math.round(accuracy)} m.` : ''}</p>
      {!adding && all.length > 0 && <>
        <p className="warn"><TriangleAlert size={15} />Pick the exact shop to ensure accurate analytics & good-find day tracking.</p>
        {here && active && !want && <section className="group live"><h3>Current Active Session</h3><div className="item"><MapPin size={18} className="pin-i" fill="currentColor" /><span className="grow"><b>{here.name}</b><small>{[here.area, `Active visit, last find ${clock(active.visit.end)}`].filter(Boolean).join(' • ')}</small></span></div>
          <button className="btn tint" disabled={busy} onClick={() => void pick(here)}>Keep Here (Lock Session)</button></section>}
        {list.length > 0 && <section className="group"><h3>{candidates?.some((c) => c.meters !== null) ? 'Nearest & Smart Candidates' : 'Saved Shops'}</h3><ul>{list.map((s) => {
          const m = dist.get(s.id)?.m, n = visits(s);
          return <li key={s.id}><button className="item" disabled={busy} onClick={() => void pick(s)}><MapPin size={18} className="pin-i" fill="currentColor" />
            <span className="grow"><b>{s.name}</b><small>{[m != null ? metres(m) : s.lat === null ? 'No pin yet' : '', s.area, plural(n, 'visit'), n > 1 && n === most && 'Most Frequent'].filter(Boolean).join(' • ')}</small></span></button></li>;
        })}</ul></section>}
        {want && !list.length && <p className="muted">No saved shop matches. Add it below.</p>}
        {all.length > 3 && <div className="search"><Search size={18} /><input type="search" aria-label="Search saved shops" placeholder="Search saved shops, floor, or area..." value={q} maxLength={60} onChange={(e) => setQ(e.target.value)} /></div>}
      </>}
      {adding || !all.length ? <ShopForm startName={q.trim()} onSaved={(s) => void pick(s)} /> : null}
      <div className={!adding && all.length && allowPending ? 'two' : 'stack'}>
        {!adding && all.length > 0 && <button className="btn soft tall" onClick={() => setAdding(true)}><span><Plus size={18} />Quick Add Shop</span><small>(Name & Floor offline)</small></button>}
        {allowPending && <button className="btn soft tall" disabled={busy} onClick={() => void pick(null)}><span><Hourglass size={18} />Save as Pending Pin</span><small>(Pin on Maps later when online)</small></button>}
      </div>
      <button className="btn line" onClick={() => closeSheet()}>{allowPending ? 'Close' : 'Cancel'}</button>
    </div>
  );
}

const savedAt = (s: Store | null) => (s ? `Saved to ${s.name}` : 'Saved. Shop is pending.');
const offerChange = (text: string, target: { visit: string } | { buy: string }) =>
  notify(text, { label: 'Change', run: () => openSheet('Which shop?', <StorePicker reason="choose" allowPending onPick={async (s) => {
    if ('visit' in target) await setVisitStore(target.visit, s?.id ?? null); else await moveBuy(target.buy, s?.id ?? null);
    closeSheet(() => notify(savedAt(s)));
  }} />) });

const outfitCount = async () => { const day = dayKey(); return outfitsFor(await db.buys.where('day').equals(day).toArray(), await db.outfits.where('day').equals(day).toArray()).length; };
/** The Sure Buy flow: store the item, then work out the shop. */
export async function sureBuy(b: NewBuy) {
  const before = await outfitCount();
  const { buy, visit, needsShop } = await addBuy(b);
  closeAll();
  const settings = await getSettings();
  const extra = settings.outfitAlert && (await outfitCount()) > before ? ' Outfit complete!' : '';
  if (!needsShop) {
    const s = visit.storeId ? (await db.stores.get(visit.storeId)) ?? null : null;
    return offerChange(savedAt(s) + (extra ? `.${extra}` : ''), { buy: buy.id });
  }
  const stores = await db.stores.toArray();
  const useGps = settings.useLocation && stores.some((s) => s.lat !== null);
  if (useGps) notify('Saved. Finding the shop', undefined, 0);
  const fix = useGps ? await getFix(6000) : null;
  const res = resolveStore(stores, fix, (await db.visits.orderBy('day').reverse().toArray()).map((v) => v.storeId ?? ''));
  // The user may have deleted the buy or set the shop while we were waiting for GPS.
  const now = await db.visits.get(visit.id);
  if (!now) return notify('Saved');
  if (now.storeId) return;
  if (res.kind === 'matched') {
    const id = await setVisitStore(visit.id, res.store.id);
    return offerChange(savedAt(res.store) + (extra ? `.${extra}` : ''), { visit: id });
  }
  notify(`Saved to your daily collection.${extra}`);
  openSheet('Which shop did you buy from?', <StorePicker reason={res.reason} accuracy={fix?.accuracy} candidates={res.candidates} allowPending onPick={async (s) => {
    if (s) await setVisitStore(visit.id, s.id);
    closeSheet(() => notify(savedAt(s)));
  }} />);
}

export const chooseShopNow = () => openSheet('Where are you?', <StorePicker reason="choose" allowPending={false} onPick={async (s) => {
  if (s) await startVisit(s.id);
  closeSheet(() => { if (s) notify(`You are at ${s.name}`); });
}} />);
export const addShop = () => openSheet('Add shop', <ShopForm onSaved={(s) => closeSheet(() => notify(`${s.name} added`))} />);
export const editShop = (shop: Store) => openSheet('Edit shop', <ShopForm shop={shop} onSaved={(s) => closeSheet(() => notify(`${s.name} updated`))} />);
export const confirmDeleteShop = (shop: Store) => openSheet('Delete shop?', <div className="stack">
  <p>{shop.name} and its pin will be deleted. Finds from this shop stay in your collection and move to pending pins.</p>
  <button className="btn danger" onClick={() => void deleteStore(shop.id).then(() => closeAll(() => notify(`${shop.name} deleted`)))}>Delete shop</button>
  <button className="btn soft" onClick={() => closeSheet()}>Keep it</button></div>);
