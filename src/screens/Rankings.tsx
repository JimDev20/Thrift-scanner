import { useDeferredValue, useMemo, useState } from 'react';
import { MapPin, Plus, Search } from 'lucide-react';
import { ScanCam } from '../ui/Art';
import { EMPTY_DATA, useBrands, useData } from '../lib/hooks';
import { searchBrands } from '../lib/match';
import { isRare, rankEditions } from '../lib/rank';
import { dayView } from '../lib/metrics';
import { dayKey, peso, pesoRange, resale } from '../lib/format';
import { SCENES, type Buy, type Scene } from '../lib/types';
import { goTab } from '../ui/nav';
import { Chips, Empty, Page, TierTag } from '../ui/bits';
import { addBrand, openBrand } from '../ui/items';
import { Tools } from '../ui/Tools';
import { setDay } from '../ui/day';
import { openDaily, PendingBanner } from './Daily';

type Filter = 'ALL' | 'TOP' | 'LIST' | Scene;
const STEP = 40;

export function Rankings() {
  const { brands, index } = useBrands(), data = useData() ?? EMPTY_DATA;
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('ALL');
  const [country, setCountry] = useState('ALL');
  const [show, setShow] = useState(STEP);
  const dq = useDeferredValue(q), today = dayKey();
  const v = dayView(data, today);
  const n = (...c: string[]) => v.buys.filter((b) => c.includes(b.category)).length;
  const countries = useMemo(() => [...new Set(brands.map((b) => b.country).filter(Boolean))].sort(), [brands]);
  const list = useMemo(() => (dq.trim() ? searchBrands(index, dq).flatMap((b) => rankEditions([b])) : rankEditions(brands))
    .filter(({ brand, edition }) => (filter === 'ALL' || (filter === 'TOP' ? isRare(edition.tier) : filter === 'LIST' ? !!brand.listed : brand.scene === filter && !brand.listed)) && (country === 'ALL' || brand.country === country)), [brands, index, dq, filter, country]);
  const mine = useMemo(() => {
    const shop = new Map(data.visits.map((x) => [x.id, data.stores.find((s) => s.id === x.storeId)?.name ?? 'Shop pending']));
    const m = new Map<string, { b: Buy; shop: string }>();
    for (const b of [...data.buys].sort((x, y) => x.at - y.at)) m.set(`${b.brandName}|${b.edition}`, { b, shop: shop.get(b.visitId) ?? 'Shop pending' });
    return m;
  }, [data]);
  const reset = <T,>(f: (x: T) => void) => (x: T) => { f(x); setShow(STEP); };
  const day = () => { setDay(null); openDaily(); };
  return (
    <Page title="ThriftScan Offline" sub="Rarity Rankings & Daily Collection" actions={<Tools />}>
      <div className="row between day-h"><h2 className="h-lg">Daily Collection</h2><button className="tally hit" onClick={day}><span>Today: {v.mythic} MYTHIC • {v.rare - v.mythic} RARE • {v.count - v.rare} OTHER</span></button></div>
      <div className="three">
        <button className="card stat" onClick={day}><b>Sure Buys Today:</b><span><em>{v.count}</em> {v.count === 1 ? 'Item' : 'Items'}</span><small>{n('top', 'outer', 'dress')} Tops, {n('bottom')} Bottoms, {n('footwear')} Footwear</small></button>
        <button className="card stat" onClick={day}><b>Outfits Formed:</b><span><em>{v.outfits.length}</em> Complete</span><small>Top + Bottom, plus Shoes</small></button>
        <button className="card stat" onClick={day}><b>Spend vs Resale:</b><span><em>{peso(v.paid)}</em></span><small>Est. {pesoRange(v.low, v.high)}</small></button>
      </div>
      <PendingBanner />
      <div className="search"><Search size={17} /><input type="search" aria-label="Search brands" placeholder={`Search ${brands.length.toLocaleString('en-PH')} brands offline...`} value={q} maxLength={60} onChange={(e) => reset(setQ)(e.target.value)} /></div>
      <Chips<Filter> label="Filter" value={filter} options={[{ value: 'ALL', label: '★ All Rarity' }, { value: 'TOP', label: 'Mythic/Rare (Top)' }, ...SCENES.map((s) => ({ value: s, label: s })), { value: 'LIST', label: 'Wider brand list' }]} onPick={reset(setFilter)} />
      <div className="rule" />
      <div className="row between"><div className="grow"><h2 className="caps">Treasure-hunt rarity rankings</h2><p className="muted" aria-live="polite">By edition and resale, {dq.trim() ? 'closest name first' : 'rarest first'}</p></div>
        <select className="slim tiny" aria-label="Country" value={country} onChange={(e) => reset(setCountry)(e.target.value)}><option value="ALL">All countries</option>{countries.map((c) => <option key={c}>{c}</option>)}</select></div>
      {!list.length && <Empty title="No brands match" text="Clear a filter, or add this brand yourself."><div className="row wrap center"><button className="btn soft" onClick={() => { setQ(''); setFilter('ALL'); setCountry('ALL'); }}>Clear filters</button><button className="btn tint" onClick={() => addBrand(q.trim())}><Plus size={18} />Add a brand</button></div></Empty>}
      <ol className="ranks">{list.slice(0, show).map(({ brand, edition: e }, i) => {
        const own = mine.get(`${brand.name}|${e.name}`);
        return (
          <li key={e.id}><button className="card rank" onClick={() => openBrand(brand, { editionId: e.id })}><span className={`no r-${e.tier.toLowerCase()}`}>{i + 1}</span>
            <span className="grow"><span className="rk-h"><b><span className="caps">{brand.name}</span>{!brand.listed && ` (${e.name})`}</b>{brand.listed ? <span className="tag t-common">Not rated</span> : <TierTag tier={e.tier} grade />}</span><small className="num">{[brand.listed ? brand.country : brand.scene, e.years ? `Made ${e.years}` : brand.since && `Founded ${brand.since}`, e.high ? `Resale: ${resale(e)}` : 'No price yet'].filter(Boolean).join(' • ')}</small>
              {own && <small className="own">{own.b.day === today ? <>Bought today • <MapPin size={13} /> {own.shop}</> : <>Saved in collection</>}</small>}</span></button></li>
        );
      })}</ol>
      <div className="two">{list.length > show && <button className="btn soft" onClick={() => setShow(show + STEP)}>Show more</button>}<button className="btn soft" onClick={() => addBrand()}><Plus size={17} />Add a brand</button></div>
      <p className="muted fine">Prices are our own estimates for used pieces in good condition, not live prices. Open a brand to check recent sales. Founding years and the wider brand list come from Wikidata.</p>
      <button className="fab" aria-label="Scan a tag" onClick={() => goTab('scan')}><ScanCam size={25} /></button>
    </Page>
  );
}
