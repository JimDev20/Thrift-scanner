import { useState } from 'react';
import { ChevronRight, Plus, Search, ShieldCheck, Trash2 } from 'lucide-react';
import { useBrands, useData } from '../lib/hooks';
import { db, deleteBuy, moveBuy } from '../lib/db';
import { uid } from '../lib/id';
import { num, peso, pesoRange, clock } from '../lib/format';
import { searchBrands, type Match, type TagFacts } from '../lib/match';
import { baseEdition, byRarity, topEdition } from '../lib/rank';
import { CATEGORIES, CATEGORY_LABEL, SCENES, TIERS, TIER_LABEL, type Brand, type Buy, type Category, type Scene, type Tier } from '../lib/types';
import { closeAll, closeSheet, notify, openSheet } from './nav';
import { Chips, Field, Pick, TierTag } from './bits';
import { StorePicker, sureBuy } from './shops';

const cats = CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABEL[c] }));
const tiers = TIERS.map((t) => ({ value: t, label: TIER_LABEL[t] }));
const usualPiece = (b: Brand): Category =>
  b.scene === 'Denim' && b.cats.includes('bottom') ? 'bottom' : b.scene === 'Footwear' ? 'footwear' : b.cats.includes('top') ? 'top' : b.cats[0] ?? 'top';
const badMoney = (s: string) => (s.trim() && (num(s) === null || num(s)! > 1e7) ? 'Enter a number, like 150.' : undefined);

const RawText = ({ raw }: { raw: string }) => (
  <details className="raw"><summary>Show the text read from the tag</summary><pre>{raw || 'Nothing readable.'}</pre></details>
);

export function BrandSheet({ brand, editionId, facts, others = [], raw, unsure }: {
  brand: Brand; editionId?: string; facts?: TagFacts; others?: Match[]; raw?: string; unsure?: boolean;
}) {
  const editions = [...brand.editions].sort(byRarity);
  const [ed, setEd] = useState(editionId ?? baseEdition(brand).id);
  const [cat, setCat] = useState<Category>(usualPiece(brand));
  const [paid, setPaid] = useState('');
  const [size, setSize] = useState(facts?.size ?? '');
  const [busy, setBusy] = useState(false);
  const e = editions.find((x) => x.id === ed) ?? editions[0]!;
  const p = num(paid);
  const buy = async () => {
    if (busy || badMoney(paid)) return;
    setBusy(true);
    try {
      await sureBuy({ brandId: brand.id, brandName: brand.name, edition: e.name, tier: e.tier, category: cat, paid: p ?? 0, low: e.low, high: e.high, size: size.trim(), note: '' });
    } catch { setBusy(false); notify('That did not save. Check your phone storage, then try again.'); }
  };
  const seen = facts && [facts.size && `Size ${facts.size}`, facts.fabric, facts.madeIn && `Made in ${facts.madeIn}`].filter(Boolean);
  return (
    <div className="stack">
      <div className="verdict">
        <div className="row between"><TierTag tier={e.tier} /><span className="muted">{[brand.country, brand.scene].filter(Boolean).join(' · ')}</span></div>
        <p className="price">{pesoRange(e.low, e.high)}</p>
        <p className="muted">Estimated resale{p !== null && p > 0 && !badMoney(paid) ? `. At ${peso(p)} you ${e.low >= p ? `could clear at least ${peso(e.low - p)}` : e.high > p ? 'only gain near the top of the range' : 'would likely lose money'}.` : ', good used condition'}</p>
      </div>
      {unsure && <p className="note">Close match, not exact. Check the spelling on the tag.</p>}
      {seen && seen.length > 0 && <p className="facts">{seen.map((s) => <span key={s as string}>{s}</span>)}</p>}
      <fieldset className="eds"><legend>Which edition is it?</legend>
        {editions.map((x) => (
          <label key={x.id} className="ed"><input type="radio" name="edition" checked={x.id === e.id} onChange={() => setEd(x.id)} />
            <span className="grow"><b>{x.name}</b><small>{x.clue}</small></span><TierTag tier={x.tier} /></label>
        ))}
      </fieldset>
      {brand.legit && <p className="legit"><ShieldCheck size={20} /><span>{brand.legit}</span></p>}
      <div><p className="lab">Type of piece</p><Chips label="Type of piece" value={cat} options={cats} onPick={setCat} /></div>
      <div className="two">
        <Field label="Price paid (₱)" inputMode="decimal" value={paid} onText={setPaid} placeholder="0" error={badMoney(paid)} />
        <Field label="Size" value={size} onText={setSize} maxLength={20} placeholder="L, 32, EU 42" />
      </div>
      <div className="sticky-act"><button className="btn main big" disabled={busy} onClick={() => void buy()}>Sure Buy</button></div>
      {others.length > 0 && <div><p className="lab">Not {brand.name}?</p><ul className="list">{others.map((m) => (
        <li key={m.brand.id}><button className="item" onClick={() => openBrand(m.brand, { editionId: m.edition.id, ...(facts ? { facts } : {}) })}><span className="grow"><b>{m.brand.name}</b><small>{m.edition.name}</small></span><ChevronRight size={18} /></button></li>))}</ul></div>}
      {raw !== undefined && <button className="btn quiet" onClick={() => openSearch()}><Search size={18} />Search by name instead</button>}
      {raw !== undefined && <RawText raw={raw} />}
      {brand.custom && <button className="btn quiet bad" onClick={() => void db.brands.delete(brand.id).then(() => closeSheet(() => notify(`${brand.name} removed from your brands`, { label: 'Undo', run: () => void db.brands.put(brand) })))}><Trash2 size={18} />Remove this brand</button>}
    </div>
  );
}
type BrandProps = Omit<Parameters<typeof BrandSheet>[0], 'brand'>;
export const openBrand = (brand: Brand, p: BrandProps = {}) => openSheet(brand.name, <BrandSheet brand={brand} {...p} />);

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
      <span className="grow"><b>{brand.name}</b><small>{t.name}</small><small className="num">{pesoRange(t.low, t.high)}</small></span><TierTag tier={t.tier} />
    </button></li>
  );
}
function SearchSheet({ raw }: { raw?: string }) {
  const { index } = useBrands();
  const [q, setQ] = useState('');
  const found = searchBrands(index, q).slice(0, 25);
  return (
    <div className="stack">
      {raw !== undefined && <p className="note">No brand found on that tag. Move closer, turn on the light, or type the name.</p>}
      <div className="search"><Search size={18} /><input data-autofocus type="search" enterKeyHint="search" aria-label="Brand name" placeholder="Type a brand, like Levi’s" value={q} maxLength={60} onChange={(e) => setQ(e.target.value)} /></div>
      {found.length > 0 && <ul className="list">{found.map((b) => <BrandRow key={b.id} brand={b} onOpen={() => openBrand(b, { editionId: baseEdition(b).id })} />)}</ul>}
      {q.trim() && <button className="btn soft" onClick={() => addBrand(q.trim())}><Plus size={18} />Add “{q.trim()}” as a new brand</button>}
      {raw !== undefined && <RawText raw={raw} />}
    </div>
  );
}
export const openSearch = (raw?: string) => openSheet('Search brands', <SearchSheet {...(raw === undefined ? {} : { raw })} />);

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
