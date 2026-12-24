import { ExternalLink, MapPin, Pencil, Plus, Store as StoreIcon, Trash2 } from 'lucide-react';
import { useData } from '../lib/hooks';
import { bestWeekday, storeRows, weekdayRows, type StoreRow } from '../lib/metrics';
import { startVisit } from '../lib/db';
import { mapsLink } from '../lib/stores';
import { peso, plural } from '../lib/format';
import { TIERS } from '../lib/types';
import { closeSheet, notify, openSheet } from '../ui/nav';
import { Empty, Page, Section, TierTag } from '../ui/bits';
import { Tools } from '../ui/Tools';
import { PinMap } from '../ui/PinMap';
import { addShop, confirmDeleteShop, editShop } from '../ui/shops';
import { PendingPins } from './Haul';

const DAYS = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];

function ShopSheet({ id }: { id: string }) {
  const data = useData();
  const r = data && storeRows(data).find((x) => x.store.id === id);
  if (!r || !data) return null;
  const best = bestWeekday(weekdayRows(data, id));
  const s = r.store;
  return (
    <div className="stack">
      {s.area && <p className="muted">{s.area}</p>}
      <dl className="stats"><div><dt>Rare outfits</dt><dd>{r.rareOutfits}</dd></div><div><dt>Rare pieces</dt><dd>{r.rare}</dd></div><div><dt>Visits</dt><dd>{r.visits}</dd></div><div><dt>Spent</dt><dd>{peso(r.paid)}</dd></div></dl>
      {r.buys > 0 && <p className="facts">{TIERS.filter((t) => r.tiers[t]).map((t) => <span key={t} className="pair"><TierTag tier={t} /> {r.tiers[t]}</span>)}</p>}
      {best && <p className="note">Best on {DAYS[best.weekday]}. {best.signal === 'proven' ? 'Proven pattern' : 'Early signal'} from {plural(best.visits, 'visit')}.</p>}
      <button className="btn main" onClick={() => void startVisit(id).then(() => closeSheet(() => notify(`You are at ${s.name}`)))}><MapPin size={18} />I am here now</button>
      <a className="btn soft" href={mapsLink(s)} target="_blank" rel="noopener noreferrer"><ExternalLink size={18} />Open in Google Maps</a>
      <button className="btn soft" onClick={() => editShop(s)}><Pencil size={18} />Edit shop or pin</button>
      <button className="btn quiet bad" onClick={() => confirmDeleteShop(s)}><Trash2 size={18} />Delete shop</button>
    </div>
  );
}
const openShop = (r: StoreRow) => openSheet(r.store.name, <ShopSheet id={r.store.id} />);

export function Shops() {
  const data = useData();
  if (!data) return <Page title="Shops">{null}</Page>;
  const rows = storeRows(data), pinned = rows.filter((r) => r.store.lat !== null);
  return (
    <Page title="Shops" sub="Bigger halo, more rare outfits" actions={<><button className="icon-btn" aria-label="Add a shop" onClick={addShop}><Plus size={22} /></button><Tools /></>}>
      {!rows.length && <Empty icon={<StoreIcon size={36} />} title="Save your first shop" text="Pin the shops you hunt in. The ones that give you rare outfits stand out on the map, even with no signal."><button className="btn main" onClick={addShop}><Plus size={18} />Add shop</button></Empty>}
      <div className={rows.length ? 'grid2' : ''}>
        {rows.length > 0 && (pinned.length ? <PinMap rows={pinned} onOpen={openShop} /> : <Empty icon={<MapPin size={32} />} title="No pins yet" text="Open a shop below and add its Google Maps pin to see it here." />)}
        <div>
          <PendingPins />
          {rows.length > 0 && <Section title="All shops" side={<span className="muted">{rows.length}</span>}><ul className="list">{rows.map((r) => (
            <li key={r.store.id}><button className="item" onClick={() => openShop(r)}><span className={`count h${r.heat}`}>{r.rareOutfits}</span>
              <span className="grow"><b>{r.store.name}</b><small>{[r.store.area, plural(r.visits, 'visit'), `${r.rare} rare`, r.store.lat === null && 'no pin'].filter(Boolean).join(' · ')}</small></span></button></li>))}</ul></Section>}
        </div>
      </div>
    </Page>
  );
}
