import { useDeferredValue, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { useBrands } from '../lib/hooks';
import { searchBrands } from '../lib/match';
import { rankBrands, topEdition } from '../lib/rank';
import { SCENES, TIERS, TIER_LABEL, type Scene, type Tier } from '../lib/types';
import { plural } from '../lib/format';
import { Chips, Empty, Page, Pick } from '../ui/bits';
import { addBrand, BrandRow, openBrand } from '../ui/items';
import { Tools } from '../ui/Tools';

export function Brands() {
  const { brands, index } = useBrands();
  const [q, setQ] = useState('');
  const [tier, setTier] = useState<Tier | 'ALL'>('ALL');
  const [scene, setScene] = useState<Scene | 'ALL'>('ALL');
  const [country, setCountry] = useState('ALL');
  const dq = useDeferredValue(q);
  const countries = [...new Set(brands.map((b) => b.country).filter(Boolean))].sort();
  const hits = dq.trim() ? searchBrands(index, dq) : brands;
  const list = rankBrands(hits.filter((b) => (tier === 'ALL' || topEdition(b).tier === tier) && (scene === 'ALL' || b.scene === scene) && (country === 'ALL' || b.country === country)));
  const filtered = !!dq.trim() || tier !== 'ALL' || scene !== 'ALL' || country !== 'ALL';
  const clear = () => { setQ(''); setTier('ALL'); setScene('ALL'); setCountry('ALL'); };
  return (
    <Page title="Brands" sub="Ranked by the rarest edition you could find" actions={<><button className="icon-btn" aria-label="Add a brand" onClick={() => addBrand()}><Plus size={22} /></button><Tools /></>}>
      <div className="search"><Search size={18} /><input type="search" aria-label="Search brands" placeholder="Search brands" value={q} maxLength={60} onChange={(e) => setQ(e.target.value)} /></div>
      <Chips label="Rarity" value={tier} options={[{ value: 'ALL', label: 'All' }, ...TIERS.map((t) => ({ value: t, label: TIER_LABEL[t] }))]} onPick={setTier} />
      <div className="two">
        <Pick label="Scene" value={scene} options={[{ value: 'ALL', label: 'All scenes' }, ...SCENES.map((s) => ({ value: s, label: s }))]} onPick={setScene} />
        <Pick label="Country" value={country} options={[{ value: 'ALL', label: 'All countries' }, ...countries.map((c) => ({ value: c, label: c }))]} onPick={setCountry} />
      </div>
      <div className="row between"><p className="muted" aria-live="polite">{plural(list.length, 'brand')}</p>{filtered && <button className="link" onClick={clear}>Clear filters</button>}</div>
      {!list.length && <Empty title="No brands match" text="Clear a filter, or add this brand yourself."><button className="btn soft" onClick={() => addBrand(q.trim())}><Plus size={18} />Add a brand</button></Empty>}
      {TIERS.map((t) => {
        const own = list.filter((b) => topEdition(b).tier === t);
        return own.length > 0 && <section className="sec" key={t}><div className="sec-h"><h2>{TIER_LABEL[t]}</h2><span className="muted">{own.length}</span></div>
          <ul className="list cols">{own.map((b) => <BrandRow key={b.id} brand={b} onOpen={() => openBrand(b)} />)}</ul></section>;
      })}
      <p className="muted fine">Prices are hand-written estimates for used pieces in good condition. Check recent sales before you pay a lot.</p>
    </Page>
  );
}
