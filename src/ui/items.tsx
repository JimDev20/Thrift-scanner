import { useState } from 'react';
import { Check, ChevronRight, CircleDollarSign, Clock, ExternalLink, Pencil, Plus, Search, Shirt, ShieldCheck, Sparkles, Star, Trash2, TriangleAlert } from 'lucide-react';
import { useBrands, useData } from '../lib/hooks';
import { db, deleteBuy, moveBuy } from '../lib/db';
import { uid } from '../lib/id';
import { num, peso, clock, resale } from '../lib/format';
import { searchBrands, type Match, type TagFacts } from '../lib/match';
import { baseEdition, byRarity, topEdition } from '../lib/rank';
import { CATEGORIES, CATEGORY_LABEL, SCENES, TIERS, TIER_LABEL, type Brand, type Buy, type Category, type Edition, type Scene, type Tier } from '../lib/types';
import { closeAll, closeSheet, goTab, notify, openSheet } from './nav';
import { asPiece, setTry } from './day';
import { Card, Chips, Field, Pick, TierTag } from './bits';
import { TagArt } from './Art';
import { Garment } from './Garment';
import { OnlinePhotos } from './ai';
import { PhotoButton } from './photos';
import { StorePicker, sureBuy } from './shops';

const cats = CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABEL[c] }));
const tiers = TIERS.map((t) => ({ value: t, label: TIER_LABEL[t] }));
const usualPiece = (b: Brand): Category =>
  b.scene === 'Denim' && b.cats.includes('bottom') ? 'bottom' : b.scene === 'Footwear' ? 'footwear' : b.cats.includes('top') ? 'top' : b.cats[0] ?? 'top';
/** The edition name says more than the brand: "Detroit jacket" is a jacket. */
const pieceOf = (b: Brand, e: Edition): Category => {
  const n = e.name.toLowerCase(), first = ([
    ['outer', /jacket|coat|parka|puffer|shell|windbreaker|trucker|down\b|trialmaster|bedale|perfecto|ma-1|m-65|nuptse|trench/], ['footwear', /boot|shoe|1460|chuck|sneaker|runner|loafer|wallabee|old skool|clifton|speedcross|xt-6/],
    ['bottom', /jeans|501|505|denim|trouser|pants|shorts|overalls|874|cargo/], ['accessory', /\bbag|cap\b|wallet|pouch|small leather|tote/], ['top', /tee|shirt|polo|knit|sweat|hoodie|fleece|jersey|flannel|print/],
  ] as [Category, RegExp][]).map(([c, r]) => [c, n.search(r)] as const).filter(([c, i]) => i >= 0 && b.cats.includes(c)).sort((x, y) => x[1] - y[1])[0];
  return first?.[0] ?? usualPiece(b);
};
const badMoney = (s: string) => (s.trim() && (num(s) === null || num(s)! > 1e7) ? 'Enter a number, like 150.' : undefined);

const RawText = ({ raw }: { raw: string }) => (
  <details className="raw"><summary>Show the text read from the tag</summary><pre>{raw || 'Nothing readable.'}</pre></details>
);

export interface Draft { brand: Brand; editionId: string; cat: Category; paid: string; size: string; note: string }
export const draftFor = (brand: Brand, editionId?: string, facts?: TagFacts): Draft => ({ brand, editionId: editionId ?? baseEdition(brand).id, cat: pieceOf(brand, brand.editions.find((e) => e.id === editionId) ?? baseEdition(brand)), paid: '', size: facts?.size ?? '', note: '' });
export const editionOf = (d: Draft): Edition => d.brand.editions.find((e) => e.id === d.editionId) ?? baseEdition(d.brand);
export const priceError = (d: Draft) => badMoney(d.paid);
/** Saves a draft through the Sure Buy flow. True when it was stored. */
export async function buyDraft(d: Draft): Promise<boolean> {
  if (badMoney(d.paid)) return false;
  const e = editionOf(d);
  try {
    await sureBuy({ brandId: d.brand.id, brandName: d.brand.name, edition: e.name, tier: e.tier, category: d.cat, paid: num(d.paid) ?? 0, low: e.low, high: e.high, size: d.size.trim(), note: d.note.trim() });
    return true;
  } catch { notify('That did not save. Check your phone storage, then try again.'); return false; }
}

/** How often this kind of piece is copied. Read from our own notes, so it is a caution and not a verdict. */
function risk(b: Brand, tier: Tier): { level: 'High' | 'Medium' | 'Low'; text: string } {
  if (/heavily faked/i.test(b.legit)) return { level: 'High', text: 'This label is copied a lot. Check every point above, and compare with photos of a real one before you pay.' };
  if (b.scene === 'Designer' || tier === 'MYTHIC') return { level: 'Medium', text: 'High prices attract copies. Look for more than one matching clue.' };
  return { level: 'Low', text: 'Rarely worth copying at this price. Check the condition instead.' };
}
/** Real sales move daily, so the app links to them instead of pretending to know. */
const live = (b: Brand, e: Edition): [string, string][] => {
  const q = encodeURIComponent(`${b.name} ${b.listed ? 'clothing' : e.name.split(/,| or /)[0]}`);
  return [['Sold items on eBay', `https://www.ebay.com/sch/i.html?_nkw=${q}&LH_Sold=1&LH_Complete=1`], ['Listings on Carousell PH', `https://www.carousell.ph/search/${q}`]];
};
const CHECKS: [string, string][] = [
  ['Tag', 'Woven or cleanly printed, sewn on straight, with no loose glue.'],
  ['Labels agree', 'The neck tag, care label and country should all fit the same years.'],
  ['Hardware', 'Zips, buttons and rivets feel solid and match each other.'],
  ['Wear', 'The tag should look about as old as the rest of the piece.'],
];

function Reference({ start, facts, others = [], raw, unsure, onChange, onSaved }: { start: Draft; facts?: TagFacts; others?: Match[]; raw?: string; unsure?: boolean; onChange?: (d: Draft) => void; onSaved?: () => void }) {
  const [d, setD] = useState(start);
  const [busy, setBusy] = useState(false);
  const { brand } = d, e = editionOf(d), p = num(d.paid), r = risk(brand, e.tier);
  const set = (x: Partial<Draft>) => { const n = { ...d, ...x }; setD(n); onChange?.(n); };
  const seen = facts && [facts.size && `Size ${facts.size}`, facts.fabric, facts.madeIn && `Made in ${facts.madeIn}`].filter(Boolean);
  const buy = async () => { if (busy) return; setBusy(true); if (await buyDraft(d)) onSaved?.(); else setBusy(false); };
  return (
    <div className="stack ref">
      <section className="card gold hero"><TagArt name={brand.name} foot={brand.country} /><div className="grow"><h3 className="caps">{brand.name} ({e.name})</h3>{brand.listed ? <span className="tag t-common">Not rated yet</span> : <TierTag tier={e.tier} full />}
        <p className="muted">{[brand.scene, brand.country, brand.since && `Founded ${brand.since}`].filter(Boolean).join(' • ')}{brand.wd && <> (<a className="src" href={`https://www.wikidata.org/wiki/${brand.wd}`} target="_blank" rel="noopener noreferrer">source</a>)</>}</p><p>Estimated Resale: <b className="num">{resale(e)}</b></p></div></section>
      {unsure && <p className="warn"><TriangleAlert size={18} />Close match, not exact. Check the spelling on the tag.</p>}
      <div className="grid2"><div className="stack">
        <Card icon={<Clock size={17} />} title={`Era & tag identifier${e.years ? ` (${e.years})` : ''}`}>
          <div className="era"><TagArt big name={brand.name} foot={brand.country} /><div><p><b>Tag and piece clues:</b></p><p className="muted">{e.clue}.</p>{e.years && <><p><b>Made:</b></p><p className="muted">{e.years}{e.src && <> (<a className="src" href={e.src} target="_blank" rel="noopener noreferrer">source</a>)</>}</p></>}<p className="muted fine">The label is a drawing. Compare with real photos below.</p></div></div>
          {seen && seen.length > 0 && <p className="facts">{seen.map((s) => <span key={s as string}>{s}</span>)}</p>}
          <fieldset className="eds"><legend>Which edition is it?</legend>{[...brand.editions].sort(byRarity).map((x) => (
            <label key={x.id} className="ed"><input type="radio" name="edition" checked={x.id === e.id} onChange={() => set({ editionId: x.id, cat: pieceOf(brand, x) })} /><span className="grow"><b>{x.name}</b><small>{x.clue}</small>{x.years && <small className="yrs">Made {x.years}{x.src && <> (<a className="src" href={x.src} target="_blank" rel="noopener noreferrer">source</a>)</>}</small>}</span>{!brand.listed && <TierTag tier={x.tier} />}</label>))}</fieldset>
        </Card>
        <Card icon={<ShieldCheck size={17} />} title="Legit check critical checklist (offline)"><ul className="checks">{brand.legit && <li><span className="box"><Check size={11} strokeWidth={4} /></span><span><b>{brand.name}:</b> {brand.legit}</span></li>}{CHECKS.map(([a, b]) => <li key={a}><span className="box"><Check size={11} strokeWidth={4} /></span><span><b>{a}:</b> {b}</span></li>)}</ul></Card>
      </div><div className="stack">
        <Card icon={<CircleDollarSign size={17} />} title="Price guidance (Philippine market)">
          <div className="row priced"><span className="thumb"><Garment cat={d.cat} /></span><p className="grow"><b>{CATEGORY_LABEL[d.cat]}</b><br />{e.high > 0 ? <>Possible price: <b className="gold-t num">{resale(e)}</b></> : 'No price yet'}</p></div>
          {e.high > 0 ? <><p><b>Thrift price benchmark:</b> <b className="gold-t num">up to {peso(e.low / 3)}</b> (a good stall price)</p><p><b>Resale range:</b> <b className="gold-t num">{resale(e)}</b> for good used condition</p>
          <p className="muted">{p !== null && p > 0 && !badMoney(d.paid) ? `At ${peso(p)} you ${e.low >= p ? `could clear at least ${peso(e.low - p)}` : e.high > p ? 'only gain near the top of the range' : 'would likely lose money'}.` : 'Our rough estimate for good used condition. The stall price is a third of the low resale.'}</p></> : <p className="muted">We have no price for this brand yet. Check recent sales below, then add your own price when you save it.</p>}
          <p className="lab">Check today's prices online</p><div className="stack tight">{live(brand, e).map(([t, u]) => <a key={t} className="btn soft" href={u} target="_blank" rel="noopener noreferrer"><ExternalLink size={17} />{t}</a>)}</div>
          {e.keys && <p className="facts"><b>High-demand keywords:</b>{e.keys.slice(0, 5).map((k) => <span key={k} className="cap">{k}</span>)}</p>}
        </Card>
        <OnlinePhotos sales={false} key={brand.id + e.id} brand={brand.name} piece={brand.listed ? '' : e.name.split(/,| or /)[0]!} />
        <Card icon={<TriangleAlert size={17} />} title="Authenticity risk index"><p><b>Risk Meter:</b> <b className={`risk-${r.level}`}>{r.level} Risk</b></p><p className="muted">{r.text}</p></Card>
        <Card icon={<Pencil size={17} />} title="Your piece and notes"><p className="lab">Type of piece</p><Chips label="Type of piece" value={d.cat} options={cats} onPick={(cat) => set({ cat })} />
          <div className="two"><Field label="Price paid (₱)" inputMode="decimal" value={d.paid} onText={(paid) => set({ paid })} placeholder="0" error={badMoney(d.paid)} /><Field label="Size" value={d.size} onText={(size) => set({ size })} maxLength={20} placeholder="L, 32, EU 42" /></div>
          <button type="button" className="btn soft" onClick={() => closeAll(() => { setTry({ title: brand.name, pieces: [{ id: '', brand: brand.name, edition: e.name, cat: d.cat, tier: e.tier, size: d.size }] }); goTab('fit'); })}><Shirt size={17} />Try on in Fitting Room</button>
          <Field label="Note" value={d.note} onText={(note) => set({ note })} maxLength={300} placeholder="Flaws, measurements" /></Card>
        {others.length > 0 && <Card title={`Not ${brand.name}?`}><ul>{others.map((m) => <li key={m.brand.id}><button className="item" onClick={() => openBrand(m.brand, { editionId: m.edition.id, ...(facts ? { facts } : {}) })}><span className="grow"><b>{m.brand.name}</b><small>{m.edition.name}</small></span><ChevronRight size={18} /></button></li>)}</ul></Card>}
        {raw !== undefined && <RawText raw={raw} />}
        {brand.custom && <button className="btn quiet bad" onClick={() => void db.brands.delete(brand.id).then(() => closeSheet(() => notify(`${brand.name} removed from your brands`, { label: 'Undo', run: () => void db.brands.put(brand) })))}><Trash2 size={18} />Remove this brand</button>}
      </div></div>
      <div className="sticky-act"><button className="btn main big" disabled={busy} onClick={() => void buy()}><Star size={17} fill="currentColor" />Add Notes & Mark as Sure Buy</button><button className="btn line" onClick={() => closeSheet()}>{onSaved ? 'Back to Scanner' : 'Back to List'}</button></div>
    </div>
  );
}
type RefProps = Omit<Parameters<typeof Reference>[0], 'start'>;
export const openReference = (d: Draft, p: RefProps = {}) => openSheet(`Legit & Era Reference: ${d.brand.name}`, <Reference start={d} {...p} />, true);
export const openBrand = (brand: Brand, { editionId, ...p }: RefProps & { editionId?: string } = {}) => openReference(draftFor(brand, editionId, p.facts), p);

function BrandForm({ name: start }: { name: string }) {
  const [name, setName] = useState(start);
  const [tier, setTier] = useState<Tier>('UNCOMMON');
  const [scene, setScene] = useState<Scene>('Everyday');
  const [low, setLow] = useState('');
  const [high, setHigh] = useState('');
  const [clue, setClue] = useState('');
  const [tried, setTried] = useState(false);
  const lo = num(low), hi = num(high);
  const order = lo !== null && hi !== null && hi < lo ? 'This should be higher than the low price.' : undefined;
  const save = async () => {
    setTried(true);
    if (!name.trim() || lo === null || hi === null || order || badMoney(low) || badMoney(high)) return;
    const id = `my-${uid()}`;
    const brand: Brand = { id, name: name.trim(), country: '', scene, cats: ['top'], aliases: [], legit: '', custom: true, editions: [{ id: `${id}--standard`, name: 'Standard', tier, low: lo, high: hi, clue: clue.trim() || 'Added by you' }] };
    await db.brands.put(brand);
    closeSheet(() => { notify(`${brand.name} added`); openBrand(brand); });
  };
  return (
    <form className="stack" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <Field label="Brand name" value={name} onText={setName} maxLength={60} error={tried && !name.trim() ? 'Enter the name on the tag.' : undefined} />
      <div><p className="lab">Rarity</p><Chips label="Rarity" value={tier} options={tiers} onPick={setTier} /></div>
      <div className="two">
        <Field label="Low resale (₱)" inputMode="decimal" value={low} onText={setLow} error={badMoney(low) ?? (tried && lo === null ? 'Enter a price.' : undefined)} />
        <Field label="High resale (₱)" inputMode="decimal" value={high} onText={setHigh} error={badMoney(high) ?? order ?? (tried && hi === null ? 'Enter a price.' : undefined)} />
      </div>
      <Pick label="Scene" value={scene} options={SCENES.map((s) => ({ value: s, label: s }))} onPick={setScene} />
      <Field label="How to spot it (optional)" value={clue} onText={setClue} maxLength={200} />
      <button className="btn main">Add brand</button>
    </form>
  );
}
export const addBrand = (name = '') => openSheet('Add a brand', <BrandForm name={name} />);

export function BrandRow({ brand, onOpen }: { brand: Brand; onOpen: () => void }) {
  const t = topEdition(brand);
  return (
    <li><button className="item" onClick={onOpen}>
      <span className="grow"><b>{brand.name}</b><small>{t.name}</small><small className="num">{resale(t)}</small></span>{brand.listed ? <span className="muted">Not rated</span> : <TierTag tier={t.tier} />}
    </button></li>
  );
}
function SearchSheet({ raw, onAsk }: { raw?: string; onAsk?: () => void }) {
  const { index } = useBrands();
  const [q, setQ] = useState('');
  const found = searchBrands(index, q).slice(0, 25);
  return (
    <div className="stack">
      {raw !== undefined && <p className="note">No brand found on that tag. Move closer, turn on the light, or type the name.</p>}
      {onAsk && <button className="btn tint" onClick={() => closeSheet(onAsk)}><Sparkles size={17} />Ask AI about this photo (online)</button>}
      <div className="search"><Search size={18} /><input data-autofocus type="search" enterKeyHint="search" aria-label="Brand name" placeholder="Type a brand, like Levi’s" value={q} maxLength={60} onChange={(e) => setQ(e.target.value)} /></div>
      {found.length > 0 && <ul className="list">{found.map((b) => <BrandRow key={b.id} brand={b} onOpen={() => openBrand(b, { editionId: baseEdition(b).id })} />)}</ul>}
      {q.trim() && <button className="btn soft" onClick={() => addBrand(q.trim())}><Plus size={18} />Add “{q.trim()}” as a new brand</button>}
      {raw !== undefined && <RawText raw={raw} />}
    </div>
  );
}
export const openSearch = (raw?: string, onAsk?: () => void) => openSheet('Search brands', <SearchSheet {...(raw === undefined ? {} : { raw })} {...(onAsk ? { onAsk } : {})} />);

function EditBuy({ buy }: { buy: Buy }) {
  const data = useData();
  const [b, setB] = useState({ brandName: buy.brandName, edition: buy.edition, tier: buy.tier, category: buy.category, paid: String(buy.paid || ''), low: String(buy.low), high: String(buy.high), size: buy.size, note: buy.note });
  const live = data?.buys.find((x) => x.id === buy.id);
  const visit = data?.visits.find((v) => v.id === (live ?? buy).visitId);
  const shop = data?.stores.find((s) => s.id === visit?.storeId);
  const lo = num(b.low), hi = num(b.high);
  const order = lo !== null && hi !== null && hi < lo ? 'This should be higher than the low price.' : undefined;
  const bad = !b.brandName.trim() || !!order || !!badMoney(b.paid) || !!badMoney(b.low) || !!badMoney(b.high);
  const save = async () => {
    if (bad) return;
    await db.buys.update(buy.id, { ...b, brandName: b.brandName.trim(), paid: num(b.paid) ?? 0, low: lo ?? 0, high: Math.max(lo ?? 0, hi ?? 0) });
    closeSheet(() => notify('Changes saved'));
  };
  const remove = async () => {
    const undo = await deleteBuy(buy.id);
    closeAll(() => notify(`${buy.brandName} deleted`, { label: 'Undo', run: () => void undo() }));
  };
  const f = <K extends keyof typeof b>(k: K) => (v: (typeof b)[K]) => setB((o) => ({ ...o, [k]: v }));
  return (
    <form className="stack" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <button type="button" className="item boxed" onClick={() => openSheet('Move to another shop', <StorePicker reason="choose" allowPending onPick={async (s) => { await moveBuy(buy.id, s?.id ?? null); closeSheet(() => notify(s ? `Moved to ${s.name}` : 'Moved to pending pins')); }} />)}>
        <span className="grow"><b>{shop?.name ?? 'Shop pending'}</b><small>Bought at {clock(buy.at)}</small></span><span className="link">Change</span></button>
      <PhotoButton buyId={buy.id} name={b.brandName} cat={b.category} />
      <button type="button" className="btn soft" onClick={() => closeAll(() => { setTry({ title: buy.brandName, pieces: [asPiece(live ?? buy)] }); goTab('fit'); })}><Shirt size={17} />Try on in Fitting Room</button>
      <Field label="Brand" value={b.brandName} onText={f('brandName')} maxLength={60} error={b.brandName.trim() ? undefined : 'Enter a brand name.'} />
      <Field label="Edition" value={b.edition} onText={f('edition')} maxLength={100} />
      <div><p className="lab">Type of piece</p><Chips label="Type of piece" value={b.category} options={cats} onPick={f('category')} /></div>
      <div><p className="lab">Rarity</p><Chips label="Rarity" value={b.tier} options={tiers} onPick={f('tier')} /></div>
      <div className="two">
        <Field label="Price paid (₱)" inputMode="decimal" value={b.paid} onText={f('paid')} placeholder="0" error={badMoney(b.paid)} />
        <Field label="Size" value={b.size} onText={f('size')} maxLength={20} />
        <Field label="Low resale (₱)" inputMode="decimal" value={b.low} onText={f('low')} error={badMoney(b.low)} />
        <Field label="High resale (₱)" inputMode="decimal" value={b.high} onText={f('high')} error={badMoney(b.high) ?? order} />
      </div>
      <Field label="Note" value={b.note} onText={f('note')} maxLength={300} placeholder="Flaws, measurements" />
      <button className="btn main" disabled={bad}>Save changes</button>
      <button type="button" className="btn quiet bad" onClick={() => void remove()}><Trash2 size={18} />Delete this piece</button>
    </form>
  );
}
export const editBuy = (b: Buy) => openSheet('Edit piece', <EditBuy buy={b} />);
