import { useState } from 'react';
import { ChevronLeft, ChevronRight, Clock, Layers, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { EMPTY_DATA, useData } from '../lib/hooks';
import { bestWeekday, dayView, pendingVisits, storeRows, weekdayRows, type DayView, type OutfitView } from '../lib/metrics';
import { clock, dayKey, dayLabel, peso, pesoRange, plural, shiftDay } from '../lib/format';
import { CATEGORY_LABEL, TIERS, TIER_LABEL, type Buy } from '../lib/types';
import { db, saveOutfit } from '../lib/db';
import { closeSheet, goTab, notify, openSheet } from '../ui/nav';
import { Empty, Field, Page, Section, Segments, TierTag } from '../ui/bits';
import { Tools } from '../ui/Tools';
import { editBuy, openSearch } from '../ui/items';
import { attachPending, editShop } from '../ui/shops';

const WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function PendingPins() {
  const data = useData() ?? EMPTY_DATA;
  const list = pendingVisits(data);
  if (!list.length) return null;
  return (
    <Section title="Pending pins" side={<span className="muted">{list.length}</span>}>
      <ul className="list">{list.map(({ visit, buys }) => (
        <li key={visit.id}><button className="item" onClick={() => attachPending(visit.id)}><Clock size={20} className="lead" />
          <span className="grow"><b>{plural(buys.length, 'piece')}, {dayLabel(visit.day)}</b><small>{buys.slice(0, 3).map((b) => b.brandName).join(', ')}{buys.length > 3 ? ' and more' : ''}</small></span><span className="link">Attach shop</span></button></li>))}</ul>
    </Section>
  );
}

const BuyRow = ({ b, shop }: { b: Buy; shop: string }) => (
  <li><button className="item" onClick={() => editBuy(b)}>
    <span className="grow"><b>{b.brandName}</b><small>{[CATEGORY_LABEL[b.category], b.size && `Size ${b.size}`, shop].filter(Boolean).join(' · ')}</small>
      <small className="num">Paid {peso(b.paid)}, resale {pesoRange(b.low, b.high)}</small></span><TierTag tier={b.tier} /></button></li>
);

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
      {view?.confirmed && <button className="btn quiet bad" onClick={() => void db.outfits.delete(view.id).then(() => closeSheet(() => notify('Outfit removed. The pieces are still in your haul.')))}><Trash2 size={18} />Remove outfit</button>}
    </div>
  );
}

function Timeline({ v }: { v: DayView }) {
  const s = v.sessions;
  const hour = 3600_000;
  const lo = Math.floor(Math.min(...s.map((x) => x.visit.start)) / hour) * hour;
  const hi = Math.max(lo + 2 * hour, Math.ceil((Math.max(...s.map((x) => x.visit.end)) + 1) / hour) * hour);
  const pct = (t: number) => ((t - lo) / (hi - lo)) * 100;
  return (
    <div className="gantt">
      {s.map((x) => {
        const w = Math.max(3, pct(x.visit.end) - pct(x.visit.start)), left = Math.min(pct(x.visit.start), 100 - w);
        return <div className="g-row" key={x.visit.id}>
          <div className="row between"><b className="clip">{x.store?.name ?? 'Shop pending'}</b>
            {x.buys.length ? <small className="num">{plural(x.buys.length, 'piece')}, {x.rare} rare</small> : <button className="link" onClick={() => void db.visits.delete(x.visit.id)}>Remove empty visit</button>}</div>
          <div className="g-track"><i className={x.rare ? 'hot' : ''} style={{ left: `${left}%`, width: `${w}%` }} /></div>
          <small>{clock(x.visit.start)}{x.visit.end - x.visit.start >= 60_000 ? ` to ${clock(x.visit.end)}` : ''}</small>
        </div>;
      })}
      <div className="g-axis num"><span>{clock(lo)}</span><span>{clock((lo + hi) / 2)}</span><span>{clock(hi)}</span></div>
    </div>
  );
}

function Day() {
  const data = useData();
  const today = dayKey();
  const [picked, setDay] = useState<string | null>(null);
  if (!data) return null;
  const day = picked ?? today;
  const v = dayView(data, day);
  const last = data.buys.reduce((m, b) => (b.day < day && b.day > m ? b.day : m), '');
  const shopOf = (b: Buy) => v.sessions.find((s) => s.visit.id === b.visitId)?.store?.name ?? 'Shop pending';
  return (
    <>
      <div className="daynav">
        <button className="icon-btn" aria-label="Previous day" onClick={() => setDay(shiftDay(day, -1))}><ChevronLeft size={22} /></button>
        <label className="daypick"><span>{dayLabel(day, today)}</span><input type="date" aria-label="Choose a day" value={day} max={today} onChange={(e) => { if (e.target.value && e.target.value <= today) setDay(e.target.value); }} /></label>
        <button className="icon-btn" aria-label="Next day" disabled={day >= today} onClick={() => setDay(shiftDay(day, 1) >= today ? null : shiftDay(day, 1))}><ChevronRight size={22} /></button>
      </div>
      {v.count > 0 && <div className="sum">
        <div className="big"><b>{v.outfits.length}</b><span>{v.outfits.length === 1 ? 'complete outfit' : 'complete outfits'}</span></div>
        <dl><div><dt>Pieces</dt><dd>{v.count}</dd></div><div><dt>Rare finds</dt><dd>{v.rare}{v.mythic ? <small> ({v.mythic} mythic)</small> : null}</dd></div>
          <div><dt>Spent</dt><dd>{peso(v.paid)}</dd></div><div><dt>Est. resale</dt><dd>{pesoRange(v.low, v.high)}</dd></div></dl>
      </div>}
      {!v.count && <Empty icon={<ShoppingBag size={36} />} title={day === today ? 'No finds yet today' : 'Nothing saved this day'} text="Scan a tag and tap Sure Buy. Your pieces, spending and outfits add up here.">
        <div className="row wrap center"><button className="btn main" onClick={() => goTab('scan')}>Scan a tag</button>{last && <button className="btn soft" onClick={() => setDay(last)}>Go to {dayLabel(last, today)}</button>}</div></Empty>}
      <div className="grid2">
        {v.count > 0 && <div>
          <Section title="Pieces" side={day === today ? <button className="link" onClick={() => openSearch()}><Plus size={16} />Add</button> : undefined}><ul className="list">{v.buys.map((b) => <BuyRow key={b.id} b={b} shop={shopOf(b)} />)}</ul></Section></div>}
        <div>
          {v.count > 0 && <Section title="Outfits" side={v.count > 1 ? <button className="link" onClick={() => openSheet('New outfit', <OutfitForm day={day} buys={v.buys} />)}><Plus size={16} />Build</button> : undefined}>
            {v.outfits.length ? <ul className="list">{v.outfits.map((o) => (
              <li key={o.id}><button className="item" onClick={() => openSheet(o.confirmed ? 'Edit outfit' : 'Save this outfit', <OutfitForm day={day} buys={v.buys} view={o} />)}><Layers size={20} className="lead" />
                <span className="grow"><b>{o.name}</b><small>{o.buys.map((b) => b.brandName).join(', ')}</small></span>{!o.confirmed && <span className="muted">Suggested</span>}</button></li>))}</ul>
              : <p className="muted">A top and a bottom from the same day make an outfit. You can also build your own set.</p>}</Section>}
          {v.sessions.length > 0 && <Section title="Timeline"><Timeline v={v} /></Section>}
        </div>
      </div>
      <PendingPins />
    </>
  );
}

function Insights() {
  const data = useData();
  const [shop, setShop] = useState('ALL');
  if (!data) return null;
  if (!data.buys.length) return <Empty title="No patterns yet" text="Your best day to hunt and your best shops appear here after your first finds." ><button className="btn main" onClick={() => goTab('scan')}>Scan a tag</button></Empty>;
  const rows = weekdayRows(data, shop === 'ALL' || !data.stores.some((s) => s.id === shop) ? undefined : shop), best = bestWeekday(rows);
  const order = [1, 2, 3, 4, 5, 6, 0].map((i) => rows[i]!);
  const shops = storeRows(data).filter((r) => r.visits || r.buys);
  return (
    <div className="grid2">
      <Section title={best ? `${WEEK[best.weekday]} is your best day${best.signal === 'early' ? ' so far' : ''}` : 'No rare finds yet'}>
        <p className="muted">{best ? `${best.rare} rare in ${plural(best.visits, 'visit')}, ${Math.round(best.hitRate * 100)}% of what you bought.` : 'Scores appear after your first rare or mythic find.'}</p>
        {data.stores.length > 1 && <select className="slim" aria-label="Shop" value={shop} onChange={(e) => setShop(e.target.value)}><option value="ALL">All shops</option>{data.stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>}
        <ul className="week">{order.map((r) => (
          <li key={r.weekday} className={r === best ? 'best' : ''}><span>{WEEK[r.weekday]!.slice(0, 3)}</span>
            <div className="w-track"><i style={{ width: `${r.score}%` }} className={r.signal} /></div><b className="num">{r.visits ? r.score : '–'}</b>
            <small>{r.signal === 'none' ? 'No visits' : `${r.signal === 'proven' ? 'Proven pattern' : 'Early signal'}, ${plural(r.visits, 'visit')}`}</small></li>))}</ul>
        <p className="muted fine">The score is half rare finds per visit and half the share of your buys that were rare. Under 3 visits is only an early signal.</p>
      </Section>
      <Section title="Shops by rarity">
        {shops.length ? <div className="scroll"><table className="matrix"><thead><tr><th scope="col">Shop</th>{TIERS.map((t) => <th scope="col" key={t}>{TIER_LABEL[t]}</th>)}</tr></thead>
          <tbody>{shops.map((r) => <tr key={r.store.id}><th scope="row"><button className="link" onClick={() => editShop(r.store)}>{r.store.name}</button></th>
            {TIERS.map((t) => <td key={t} className={r.tiers[t] ? `on ${t === 'MYTHIC' || t === 'RARE' ? 'hot' : ''}` : ''}>{r.tiers[t]}</td>)}</tr>)}</tbody></table></div>
          : <p className="muted">Attach a shop to your pending pins to compare shops.</p>}
      </Section>
    </div>
  );
}

export function Haul() {
  const [view, setView] = useState<'day' | 'insights'>('day');
  return (
    <Page title="Haul" actions={<Tools />}>
      <Segments label="View" value={view} options={[{ value: 'day', label: 'Daily collection' }, { value: 'insights', label: 'Patterns' }]} onPick={setView} />
      {view === 'day' ? <Day /> : <Insights />}
    </Page>
  );
}
