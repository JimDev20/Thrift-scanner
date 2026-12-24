import { useState, type CSSProperties } from 'react';
import { BadgeCheck, CalendarDays, ChartNoAxesColumn, ExternalLink, Grid3x3, MapPin, Pencil, Plus, Shirt, Star, Store as StoreIcon, Trash2, X } from 'lucide-react';
import { useData } from '../lib/hooks';
import { bestWeekday, dayView, storeRows, weekdayRows, type Data, type DayView, type StoreRow, type WeekdayRow } from '../lib/metrics';
import { db, startVisit } from '../lib/db';
import { clock, dayLabel, duration, plural } from '../lib/format';
import { byRarity } from '../lib/rank';
import { mapsLink } from '../lib/stores';
import { TIER_LABEL, type Tier } from '../lib/types';
import { notify } from '../ui/nav';
import { Card, Empty, Page } from '../ui/bits';
import { Tools } from '../ui/Tools';
import { PinMap } from '../ui/PinMap';
import { addShop, confirmDeleteShop, editShop } from '../ui/shops';
import { useDay } from '../ui/day';
import { DayNav, openDaily, PendingBanner } from './Daily';

const WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SHOWN: Tier[] = ['MYTHIC', 'RARE', 'UNCOMMON'];
const pc = (n: number) => `${Math.round(n * 100)}%`;
const signal = (r: WeekdayRow) => (r.signal === 'proven' ? 'Proven pattern' : 'Early signal');

function Gantt({ v }: { v: DayView }) {
  const s = v.sessions, hour = 3600_000, max = 5;
  const lo = Math.floor(Math.min(...s.map((x) => x.visit.start)) / hour) * hour;
  const hi = Math.max(lo + 4 * hour, Math.ceil((Math.max(...s.map((x) => x.visit.end)) + 1) / hour) * hour);
  const at = (t: number) => ((t - lo) / (hi - lo)) * 100, ticks = [0, 1, 2, 3].map((i) => lo + ((hi - lo) * i) / 4);
  return (
    <div className="gantt">
      <div className="g-axis num"><span>{dayLabel(v.day)}</span><div>{ticks.map((t) => <i key={t}>{clock(t).replace(':00', '')}</i>)}</div></div>
      {s.map(({ visit, store, buys, rare }) => {
        const tiles = [...buys].sort(byRarity), cut = tiles.length > max ? tiles.slice(0, max - 1) : tiles;
        const px = Math.max(24, (cut.length + (tiles.length > max ? 1 : 0)) * 20 + 8), mythic = buys.filter((b) => b.tier === 'MYTHIC').length;
        return (
          <div className="g-row" key={visit.id}>
            <div className="g-name"><small className="num">{clock(visit.start)}{visit.end - visit.start >= 60_000 ? ` to ${clock(visit.end)}` : ''}</small><b>{store?.name ?? 'Shop pending'}</b></div>
            <div className="g-track"><div className={`g-bar ${rare ? 'hot' : ''}`} style={{ left: `min(${at(visit.start)}%, calc(100% - ${px}px))`, width: `max(${at(visit.end) - at(visit.start)}%, ${px}px)` }}>
              {cut.map((b) => <i key={b.id} className={`k-${b.tier.toLowerCase()}`} title={TIER_LABEL[b.tier]}>{b.tier[0]}</i>)}{tiles.length > max && <i className="k-common">+{tiles.length - cut.length}</i>}</div></div>
            <small className="g-sum num">{duration(visit.end - visit.start)}, {buys.length ? <>{plural(buys.length, 'find')}{mythic ? `, ${mythic} mythic` : ''}{rare - mythic ? `, ${rare - mythic} rare` : ''}</> : <button className="link" onClick={() => void db.visits.delete(visit.id)}>Remove empty visit</button>}</small>
          </div>
        );
      })}
      <button className="g-foot" onClick={openDaily}>Total: {plural(v.count, 'find')} across {plural(s.length, 'shop')} • {plural(v.outfits.length, 'outfit')}</button>
    </div>
  );
}

function Matrix({ rows, onOpen }: { rows: StoreRow[]; onOpen: (r: StoreRow) => void }) {
  const max = Math.max(1, ...rows.flatMap((r) => SHOWN.map((t) => r.tiers[t])));
  return (
    <div className="scroll"><table className="matrix"><thead><tr><th scope="col">Shop</th>{SHOWN.map((t) => <th scope="col" key={t}>{TIER_LABEL[t]}</th>)}<th scope="col">Outfits</th><th scope="col">Total</th></tr></thead>
      <tbody>{rows.map((r) => <tr key={r.store.id}><th scope="row"><button onClick={() => onOpen(r)}>{r.store.name}</button></th>
        {SHOWN.map((t) => <td key={t} className={t === 'MYTHIC' ? 'm' : 'g'} style={{ '--a': `${r.tiers[t] ? 22 + (r.tiers[t] / max) * 38 : 0}%` } as CSSProperties}>{r.tiers[t]}</td>)}<td>{r.outfits}</td><td>{r.buys}</td></tr>)}</tbody></table></div>
  );
}

function GoodDays({ data, shop, setShop }: { data: Data; shop: string; setShop: (s: string) => void }) {
  const known = data.stores.find((s) => s.id === shop);
  const rows = weekdayRows(data, known?.id), best = bestWeekday(rows), next = bestWeekday(rows.filter((r) => r !== best));
  const tone = (r: WeekdayRow) => (r === best ? 'best' : !r.visits ? 'none' : r.hitRate >= 0.45 ? 'hi' : r.hitRate >= 0.25 ? 'mid' : 'lo');
  return (
    <div className="stack">
      <p className="muted">Share of your finds that were rare or mythic, by day{known ? ` at ${known.name}` : ', all shops'}.</p>
      <ul className="heat">{[1, 2, 3, 4, 5, 6, 0].map((i) => rows[i]!).map((r) => (
        <li key={r.weekday}><span>{WEEK[r.weekday]!.slice(0, 3)}</span><div role="img" className={`${tone(r)} ${r.signal === 'early' ? 'early' : ''}`} aria-label={`${WEEK[r.weekday]}: ${r.visits ? `${pc(r.hitRate)} rare, ${plural(r.visits, 'visit')}` : 'no visits'}`}><b className="num">{r.buys ? pc(r.hitRate) : '–'}</b>{r === best && <small>Best</small>}</div></li>))}</ul>
      {best ? <div className="row wrap">{[best, next].map((r, i) => r && <p key={r.weekday} className={`badge ${i ? 'green' : ''}`}><BadgeCheck size={20} /><span><b>{WEEK[r.weekday]}: {pc(r.hitRate)} rare</b><small>{signal(r)}, {plural(r.visits, 'visit')}</small></span></p>)}</div> : <p className="muted">Your best day appears after your first rare or mythic find.</p>}
      {data.stores.length > 0 && <label className="field"><span className="lab">Selected shop</span><select value={known?.id ?? 'ALL'} onChange={(e) => setShop(e.target.value)}><option value="ALL">All shops</option>{data.stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}
      {known && best && <p>Best day: <b className="gold-t">{WEEK[best.weekday]}</b>, {best.perVisit.toFixed(1)} rare finds per visit</p>}
      <p className="muted fine">Days are ranked by rare finds per visit and rare share together. A dashed box has under 3 visits, so treat it as an early signal.</p>
    </div>
  );
}

function MapView({ data, rows, onStats }: { data: Data; rows: StoreRow[]; onStats: (id: string) => void }) {
  const [top, setTop] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const pinned = rows.filter((r) => r.store.lat !== null), stars = pinned.filter((r) => r.rareOutfits > 0), r = rows.find((x) => x.store.id === sel);
  const best = r && bestWeekday(weekdayRows(data, r.store.id));
  if (!rows.length) return <Empty icon={<StoreIcon size={36} />} title="Save your first shop" text="Pin the shops you hunt in. The ones that give you rare outfits glow on the map, even with no signal."><button className="btn main" onClick={addShop}><Plus size={18} />Add shop</button></Empty>;
  const choose = (id: string) => { setSel(id); requestAnimationFrame(() => document.querySelector('.selected')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })); };
  return (
    <div className="mapwrap stack">
      <div className="row between wrap"><p className="muted"><MapPin size={15} className="inline" /> {plural(pinned.length, 'shop')} on the map • {stars.length} with rare outfits</p>
        <div className="segs small" role="group" aria-label="Pins shown"><button aria-pressed={!top} onClick={() => setTop(false)}>All shops</button><button aria-pressed={top} disabled={!stars.length} onClick={() => setTop(true)}>Top rare finds</button></div></div>
      <div className="maparea">
        {pinned.length ? <PinMap rows={top && stars.length ? stars : pinned} selected={sel} onOpen={(x) => choose(x.store.id)} /> : <Empty icon={<MapPin size={32} />} title="No pins yet" text="Choose a shop below, then add its Google Maps pin." />}
        {r && <section className="card selected" aria-label={`Selected: ${r.store.name}`}><div className="card-h"><MapPin size={20} /><h2>{r.store.name}</h2><button className="icon-btn" aria-label="Close shop details" onClick={() => setSel(null)}><X size={20} /></button></div>
          <ul className="sel-l"><li><Shirt size={17} /><span>{plural(r.rareOutfits, 'rare outfit')} • {plural(r.buys, 'find')} • {pc(r.hitRate)} rare</span></li><li><CalendarDays size={17} />{best ? <span>Best day: <b>{WEEK[best.weekday]}</b> ({signal(best).toLowerCase()})</span> : <span>No best day yet</span>}</li>
            <li><MapPin size={17} />{r.store.lat !== null ? <span className="num">{r.store.lat.toFixed(4)}, {r.store.lng!.toFixed(4)} (stored offline)</span> : <span>No pin yet</span>}</li></ul>
          <div className="two"><a className="btn soft" href={mapsLink(r.store)} target="_blank" rel="noopener noreferrer"><ExternalLink size={17} />Google Maps</a><button className="btn soft" onClick={() => onStats(r.store.id)}><ChartNoAxesColumn size={17} />Shop analytics</button>
            <button className="btn tint" onClick={() => void startVisit(r.store.id).then(() => notify(`You are at ${r.store.name}`))}>I am here now</button><button className="btn soft" onClick={() => editShop(r.store)}><Pencil size={17} />Edit or pin</button></div>
          <button className="btn quiet bad" onClick={() => confirmDeleteShop(r.store)}><Trash2 size={17} />Delete shop</button></section>}
      </div>
      <PendingBanner />
      <Card icon={<StoreIcon size={20} />} title="Marked shops" side={<button className="link" onClick={addShop}><Plus size={16} />Add shop</button>}><ul>{rows.map((x, i) => (
        <li key={x.store.id}><button className="item" aria-pressed={x.store.id === sel} onClick={() => choose(x.store.id)}><span className={`count h${x.heat}`}>{x.heat === 3 ? <Star size={18} fill="currentColor" /> : i + 1}</span><span className="grow"><b>{x.store.name}</b><small>{[x.store.area, plural(x.visits, 'visit'), `${x.rare} rare`, x.store.lat === null && 'no pin'].filter(Boolean).join(' • ')}</small></span></button></li>))}</ul></Card>
      <p className="muted fine">Distances are true, but streets are not shown. Open Google Maps for directions.</p>
    </div>
  );
}

type View = 'timeline' | 'matrix' | 'days' | 'map';
const VIEWS: [View, string][] = [['timeline', 'Timeline'], ['matrix', 'Matrix'], ['days', 'Good days'], ['map', 'Map']];

export function Analytics() {
  const data = useData(), day = useDay();
  const [view, setView] = useState<View>('timeline');
  const [shop, setShop] = useState('ALL');
  const go = (v: View) => { setView(v); requestAnimationFrame(() => document.getElementById(v === 'map' ? 'a-top' : `a-${v}`)?.scrollIntoView({ block: 'start' })); };
  const tabs = <nav className="utabs" id="a-top" aria-label="Analytics">{VIEWS.map(([v, l]) => <button key={v} aria-current={view === v ? 'true' : undefined} onClick={() => go(v)}>{l}</button>)}</nav>;
  const head = { title: view === 'map' ? 'Offline Map & Marked Shops' : 'Hunt Analytics & Shop Metrics', actions: <Tools />, tabs };
  if (!data) return <Page {...head}>{null}</Page>;
  const rows = storeRows(data), v = dayView(data, day), used = rows.filter((r) => r.visits || r.buys);
  const stats = (id: string) => { setShop(id); go('days'); };
  return (
    <Page {...head}>
      {view === 'map' ? <MapView data={data} rows={rows} onStats={stats} /> : <div className="stack">
        <PendingBanner />
        <div className="grid2"><div className="stack">
          <Card id="a-timeline" icon={<CalendarDays size={20} />} title="Daily hunt timeline"><DayNav />{v.sessions.length ? <Gantt v={v} /> : <Empty title="No hunt this day" text="Each shop you buy from appears here as a bar." />}</Card>
          <Card id="a-matrix" icon={<Grid3x3 size={20} />} title="Shop × rarity matrix">{used.length ? <Matrix rows={used} onOpen={(r) => stats(r.store.id)} /> : <p className="muted">Shops appear here after your first find with a shop.</p>}</Card></div>
          <Card id="a-days" icon={<Star size={20} />} title="Weekday good-find analytics"><GoodDays data={data} shop={shop} setShop={setShop} /></Card></div>
      </div>}
    </Page>
  );
}
