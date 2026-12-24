import { useEffect, useMemo, useRef, useState } from 'react';
import { Info, LocateFixed, Maximize, Minus, Plus } from 'lucide-react';
import { project } from '../lib/stores';
import { plural } from '../lib/format';
import type { StoreRow } from '../lib/metrics';
import { getFix } from '../lib/platform';
import { notify } from './nav';

interface View { x: number; y: number; k: number } // centre in metres, pixels per metre
const MINK = 0.00001, MAXK = 8, M = 111320;
const KEY = 'streets';
const wanted = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };

/** OpenStreetMap tiles under the pins. Off until the user asks, because tiles show the server which area is open. */
function Streets({ lat0, lng0, v, w, h }: { lat0: number; lng0: number; v: View; w: number; h: number }) {
  const cos = Math.cos((lat0 * Math.PI) / 180), z = Math.max(3, Math.min(19, Math.round(Math.log2(156543 * cos * v.k)))), n = 2 ** z;
  const lng = (x: number) => lng0 + x / (M * cos), lat = (y: number) => lat0 - y / M;
  const tx = (g: number) => ((g + 180) / 360) * n, ty = (a: number) => { const r = (Math.max(-85, Math.min(85, a)) * Math.PI) / 180; return ((1 - Math.asinh(Math.tan(r)) / Math.PI) / 2) * n; };
  const px = (t: number) => ((t / n) * 360 - 180 - lng0) * M * cos, py = (t: number) => (lat0 - (Math.atan(Math.sinh(Math.PI * (1 - (2 * t) / n))) * 180) / Math.PI) * M;
  const x0 = Math.floor(tx(lng(v.x - w / 2 / v.k))), x1 = Math.floor(tx(lng(v.x + w / 2 / v.k))), y0 = Math.max(0, Math.floor(ty(lat(v.y - h / 2 / v.k)))), y1 = Math.min(n - 1, Math.floor(ty(lat(v.y + h / 2 / v.k))));
  if ((x1 - x0 + 1) * (y1 - y0 + 1) > 40) return null;
  const out = [];
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
    const l = (px(x) - v.x) * v.k + w / 2, r = (px(x + 1) - v.x) * v.k + w / 2, t = (py(y) - v.y) * v.k + h / 2, b = (py(y + 1) - v.y) * v.k + h / 2;
    out.push(<image key={`${z}/${x}/${y}`} href={`https://tile.openstreetmap.org/${z}/${((x % n) + n) % n}/${y}.png`} x={l} y={t} width={r - l + 0.6} height={b - t + 0.6} preserveAspectRatio="none" />);
  }
  return <g className="streets">{out}</g>;
}

/** Your pins at true distances with no street tiles, so it works with no signal. */
export function PinMap({ rows, selected, onOpen }: { rows: StoreRow[]; selected: string | null; onOpen: (r: StoreRow) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [view, setView] = useState<View | null>(null);
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null);
  const [finding, setFinding] = useState(false);
  const [streets, setStreets] = useState(wanted);
  const flip = () => { const on = !streets; setStreets(on); try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* private window */ } if (on && !navigator.onLine) notify('Streets appear when you are online. Your pins work without them.'); };
  const mid = useMemo(() => { const p = rows.filter((r) => r.store.lat !== null); return { lat0: p.reduce((t, r) => t + r.store.lat!, 0) / p.length, lng0: p.reduce((t, r) => t + r.store.lng!, 0) / p.length }; }, [rows]);
  const ptr = useRef(new Map<number, { x: number; y: number }>());
  const moved = useRef(0);
  const byId = useMemo(() => new Map(rows.map((r) => [r.store.id, r])), [rows]);
  const pins = useMemo(() => {
    const raw = project(rows.map((r) => r.store));
    // Stalls saved at the same spot are fanned out so each one can be tapped.
    const groups = new Map<string, typeof raw>();
    for (const p of raw) { const g = `${Math.round(p.x / 2)},${Math.round(p.y / 2)}`; groups.set(g, [...(groups.get(g) ?? []), p]); }
    return [...groups.values()].flatMap((g) => g.map((p, i) => (g.length === 1 ? p : { ...p, x: p.x + 8 * Math.cos((i / g.length) * 2 * Math.PI), y: p.y + 8 * Math.sin((i / g.length) * 2 * Math.PI) })));
  }, [rows]);
  const mePos = useMemo(() => {
    const s = rows.find((r) => r.store.lat !== null)?.store, at = s && pins.find((p) => p.store.id === s.id);
    if (!me || !s || !at) return null;
    return { x: at.x + (me.lng - s.lng!) * 111320 * Math.cos((s.lat! * Math.PI) / 180), y: at.y - (me.lat - s.lat!) * 111320 };
  }, [me, rows, pins]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e!.contentRect.width, h: e!.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const fit = useMemo<View>(() => {
    const pts = mePos ? [...pins, mePos] : pins;
    if (!pts.length || !size.w) return { x: 0, y: 0, k: 1 };
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const k = Math.min((size.w - 130) / Math.max(60, x1 - x0), (size.h - 160) / Math.max(60, y1 - y0)), kk = Math.min(MAXK, Math.max(MINK, k));
    // Labels hang under the pins, so the pins sit a little high to stay clear of the scale bar
    return { x: (x0 + x1) / 2, y: (y0 + y1) / 2 + 35 / kk, k: kk };
  }, [pins, size, mePos]);
  const v = view ?? fit;
  const sx = (x: number) => (x - v.x) * v.k + size.w / 2, sy = (y: number) => (y - v.y) * v.k + size.h / 2;
  const zoom = (f: number) => setView({ ...v, k: Math.min(MAXK, Math.max(MINK, v.k * f)) });

  const move = (e: React.PointerEvent) => {
    const old = ptr.current.get(e.pointerId);
    if (!old) return;
    const rest = [...ptr.current.entries()].filter(([id]) => id !== e.pointerId).map(([, p]) => p)[0];
    const now = { x: e.clientX, y: e.clientY };
    moved.current += Math.abs(now.x - old.x) + Math.abs(now.y - old.y);
    ptr.current.set(e.pointerId, now);
    if (moved.current < 6) return;
    if (rest) {
      const d0 = Math.hypot(old.x - rest.x, old.y - rest.y), d1 = Math.hypot(now.x - rest.x, now.y - rest.y);
      if (d0 > 10 && d1 > 10) zoom(d1 / d0);
    } else setView({ ...v, x: v.x - (now.x - old.x) / v.k, y: v.y - (now.y - old.y) / v.k });
  };
  const up = (e: React.PointerEvent) => { ptr.current.delete(e.pointerId); };
  const nice = (m: number) => { const p = 10 ** Math.floor(Math.log10(m)); return (m / p >= 5 ? 5 : m / p >= 2 ? 2 : 1) * p; };
  const bar = nice(90 / v.k);
  const locate = async () => {
    setFinding(true);
    const f = await getFix();
    setFinding(false);
    if (!f) return notify('Could not get your location. Check that location is on.');
    setMe(f); setView(null);
  };
  // Best shops claim label space first; a name that would collide is left out until you zoom in.
  const taken: [number, number, number, number][] = [];
  const order = new Map(rows.map((r, i) => [r.store.id, i]));
  const drawn = [...pins].sort((a, b) => order.get(a.store.id)! - order.get(b.store.id)!).map((p) => {
    const name = (p.store.name.length > 18 ? p.store.name.slice(0, 17) + '…' : p.store.name).toUpperCase();
    const x = sx(p.x), y = sy(p.y), r = byId.get(p.store.id)!, note = r.rareOutfits ? `${r.heat === 3 ? `★ #${order.get(p.store.id)! + 1} MOST RARE` : `#${order.get(p.store.id)! + 1} ${r.heat === 2 ? 'HIGH YIELD' : 'GOOD FINDS'}`} (${r.rareOutfits})` : '';
    const w = Math.max(name.length * 7.9, note.length * 6.6 + 14) + 6, top = y + (r.heat === 3 ? 30 : 24), b: [number, number, number, number] = [x - w / 2, top, x + w / 2, top + (note ? 42 : 20)];
    const show = !taken.some((t) => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]);
    if (show) taken.push(b);
    return { r, x, y, name, note, show, off: top - y };
  });
  return (
    <div className="map" ref={box} onPointerDown={(e) => { moved.current = 0; ptr.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); }}
      onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={up}>
      {size.w > 0 && <svg width={size.w} height={size.h} role="group" aria-label="Map of your pinned shops">
        {streets && <Streets {...mid} v={v} w={size.w} h={size.h} />}
        {!streets && [1, 2, 3, 4].map((i) => <circle key={i} className="ring" cx={size.w / 2} cy={size.h / 2} r={bar * v.k * i} />)}
        {mePos && <g className="me"><circle cx={sx(mePos.x)} cy={sy(mePos.y)} r={16} /><circle cx={sx(mePos.x)} cy={sy(mePos.y)} r={6} /></g>}
        {[...drawn].reverse().map(({ r, x, y, name, note, show, off }) => (
          <g key={r.store.id} className={`pin h${r.heat} ${r.store.id === selected ? 'sel' : ''}`} role="button" tabIndex={0} transform={`translate(${x} ${y})`}
            aria-label={`${r.store.name}, ${plural(r.rareOutfits, 'rare outfit')}`}
            onClick={() => { if (moved.current < 6) onOpen(r); }} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(r); } }}>
            <circle r={26} fill="transparent" />{r.heat > 0 && <><circle className="halo" r={r.heat === 3 ? 34 : 26} /><circle className="ringed" r={r.heat === 3 ? 26 : 21} /></>}
            <path className="dot" d="M0 14C-7 5-10 1-10-4a10 10 0 0 1 20 0c0 5-3 9-10 18z" transform={r.heat === 3 ? 'scale(1.25)' : undefined} />
            {r.heat === 3 ? <path className="star" d="M0-12l2.3 4.8 5.2.7-3.8 3.7.9 5.2L0-.1l-4.6 2.5.9-5.2-3.8-3.7 5.2-.7z" /> : <circle className="hole" cy="-4" r="3.6" />}
            {show && <><text className="nm" dy={off + 12}>{name}</text>{note && <><rect className="nb" x={-(note.length * 6.6 + 14) / 2} y={off + 19} width={note.length * 6.6 + 14} height={20} rx={5} /><text className="nt" dy={off + 33}>{note}</text></>}</>}
          </g>))}
      </svg>}
      <button className="map-info" aria-pressed={streets} onClick={flip}><Info size={15} /><span>{streets ? 'Hide streets. Your pins stay offline.' : 'Show streets (needs internet)'}</span></button>
      <div className="map-ctl"><button aria-label="Zoom in" onClick={() => zoom(1.6)}><Plus size={20} /></button><button aria-label="Zoom out" onClick={() => zoom(1 / 1.6)}><Minus size={20} /></button>
        <button aria-label="Show all pins" onClick={() => setView(null)}><Maximize size={18} /></button><button aria-label="Show where I am" disabled={finding} onClick={() => void locate()}><LocateFixed size={18} /></button></div>
      <div className="scale num"><i style={{ width: bar * v.k }} />{bar >= 1000 ? `${bar / 1000} km` : `${bar} m`}<span>North is up</span></div>
      {streets && <a className="osm src" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap</a>}
    </div>
  );
}
