import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { Camera, ChevronRight, Flashlight, ImageUp, MapPin, Ruler, ScanBarcode, Search, SlidersHorizontal, Sparkles, Star } from 'lucide-react';
import { useActive, useBrands, useSettings } from '../lib/hooks';
import { endVisit } from '../lib/db';
import { fileToCanvas, scan, toCanvas } from '../lib/ocr';
import { readFacts, type Match, type TagFacts } from '../lib/match';
import { resale } from '../lib/format';
import { LocalPill, TierTag } from '../ui/bits';
import { chooseShopNow } from '../ui/shops';
import { askAI, openKey, Waiting } from '../ui/ai';
import { aiKey } from '../lib/ai';
import { addBrand, buyDraft, draftFor, editionOf, openReference, openSearch, priceError, type Draft } from '../ui/items';
import { goTab, notify } from '../ui/nav';
import { openFit } from './Fit';

type Cam = 'idle' | 'starting' | 'live' | 'denied' | 'none';
type Caps = MediaTrackCapabilities & { torch?: boolean; zoom?: { min: number; max: number; step?: number } };
const MSG: Record<Exclude<Cam, 'live'>, [string, string]> = {
  idle: ['Point at the tag', 'Neck tags, care labels and shoe tongues all work. Scanning stays on your phone.'],
  starting: ['Starting camera', 'Allow the camera if your phone asks.'],
  denied: ['Camera is blocked', 'Allow the camera for this app in your phone settings, or use a photo.'],
  none: ['No camera here', 'Use a photo of the tag, or search by name.'],
};

/** A small copy of the user's photo, shown behind the result. */
const preview = (c: HTMLCanvasElement) => { const k = Math.min(1, 900 / Math.max(c.width, c.height)), o = document.createElement('canvas'); o.width = Math.max(1, c.width * k); o.height = Math.max(1, c.height * k); o.getContext('2d')?.drawImage(c, 0, 0, o.width, o.height); return o.toDataURL('image/jpeg', 0.8); };

export function Scan({ paused }: { paused: boolean }) {
  const { index } = useBrands();
  const active = useActive(), settings = useSettings();
  const video = useRef<HTMLVideoElement>(null), box = useRef<HTMLDivElement>(null), aim = useRef<HTMLDivElement>(null), file = useRef<HTMLInputElement>(null), aiFile = useRef<HTMLInputElement>(null);
  const stream = useRef<MediaStream | null>(null), turn = useRef(0), alive = useRef(true);
  const [cam, setCam] = useState<Cam>('idle');
  const [caps, setCaps] = useState<Caps>({});
  const [torch, setTorch] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [busy, setBusy] = useState(false);
  const [snap, setSnap] = useState('');
  const [asking, setAsking] = useState(false);
  const quit = useRef<AbortController | null>(null), resume = useRef(false);
  const [saving, setSaving] = useState(false);
  const [found, setFound] = useState<{ d: Draft; facts: TagFacts; others: Match[]; raw: string; unsure: boolean } | null>(null);
  const hw = !!caps.zoom && caps.zoom.max > caps.zoom.min;

  const stop = useCallback(() => {
    turn.current++;
    stream.current?.getTracks().forEach((t) => { t.onended = null; t.stop(); });
    stream.current = null;
    if (video.current) video.current.srcObject = null;
    setTorch(false); setZoom(1);
  }, []);
  const start = useCallback(async () => {
    stop();
    const mine = turn.current;
    if (!navigator.mediaDevices?.getUserMedia) return setCam('none');
    setCam('starting');
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
      if (mine !== turn.current) return s.getTracks().forEach((t) => t.stop()); // the user already left
      stream.current = s;
      const t = s.getVideoTracks()[0]!;
      t.onended = () => { stop(); setCam('idle'); };
      setCaps((t.getCapabilities?.() ?? {}) as Caps);
      const v = video.current!;
      v.srcObject = s;
      await v.play().catch(() => {});
      if (mine === turn.current) setCam('live');
    } catch (e) {
      if (mine !== turn.current) return;
      const n = (e as Error).name;
      setCam(n === 'NotAllowedError' || n === 'SecurityError' ? 'denied' : 'none');
    }
  }, [stop]);

  useEffect(() => {
    alive.current = true;
    const wake = () => navigator.permissions?.query({ name: 'camera' as PermissionName }).then((p) => { if (alive.current && p.state === 'granted' && !document.hidden && !stream.current && !quit.current) void start(); }).catch(() => {});
    void wake();
    // Release the camera in the background: it drains the battery and blocks other apps.
    const vis = () => { if (document.hidden) { stop(); setCam('idle'); } else void wake(); };
    document.addEventListener('visibilitychange', vis);
    return () => { alive.current = false; document.removeEventListener('visibilitychange', vis); stop(); };
  }, [start, stop]);
  useEffect(() => {
    if (paused) video.current?.pause(); else if (stream.current) void video.current?.play().catch(() => {});
  }, [paused]);

  const track = () => stream.current?.getVideoTracks()[0];
  const setLight = async (on: boolean) => {
    try { await track()?.applyConstraints({ advanced: [{ torch: on } as MediaTrackConstraintSet] }); setTorch(on); } catch { notify('The light is not available on this camera.'); }
  };
  const changeZoom = (z: number) => {
    setZoom(z);
    if (hw) track()?.applyConstraints({ advanced: [{ zoom: Math.min(caps.zoom!.max, Math.max(caps.zoom!.min, z * Math.max(1, caps.zoom!.min))) } as MediaTrackConstraintSet] }).catch(() => {});
  };
  const read = async (get: () => Promise<HTMLCanvasElement> | HTMLCanvasElement, keep = false) => {
    if (busy) return;
    setBusy(true);
    setFound(null);
    try {
      const shot = await get();
      if (keep) setSnap(preview(shot));
      const { text, matches } = await scan(shot, index);
      if (!alive.current) return;
      const m = matches[0];
      if (m) { const facts = readFacts(text); setFound({ d: draftFor(m.brand, m.edition.id, facts), facts, others: matches.slice(1, 4), raw: text, unsure: m.score < 0.85 }); }
      else openSearch(text, () => void ask(() => shot));
    } catch (e) {
      if (alive.current) notify((e as Error).message === 'unreadable' ? 'That photo could not be opened. Try another one.' : 'Scanning files are not on this phone yet. Connect once, then try again.', { label: 'Search', run: () => openSearch() });
    } finally { if (alive.current) setBusy(false); }
  };
  /** Online search with the user's own key. One photo is taken and frozen, so the phone need not be held up while waiting. */
  const ask = async (get: () => Promise<HTMLCanvasElement> | HTMLCanvasElement, again = false) => {
    if (busy || quit.current) return;
    let shot: HTMLCanvasElement;
    try { shot = await get(); } catch { return notify('That photo could not be opened. Try another one.'); }
    if (!aiKey.get()) return openKey(() => void ask(() => shot, !!stream.current));
    const c = new AbortController();
    quit.current = c; resume.current = again || !!stream.current;
    setSnap(preview(shot)); setAsking(true); stop(); setCam('idle');
    await askAI(shot, index, { open: (b, f) => openReference({ ...draftFor(b, undefined, { size: f.size || null, madeIn: null, fabric: null }), cat: f.cat }), add: addBrand }, c.signal, () => alive.current);
    quit.current = null;
    if (alive.current) { setAsking(false); setSnap(''); }
  };
  // The camera comes back once the answer is closed.
  useEffect(() => { if (!paused && !asking && resume.current) { resume.current = false; void start(); } }, [paused, asking, start]);
  const askNow = () => { const v = video.current; if (live && v?.videoWidth) void ask(() => toCanvas(v, 0, 0, v.videoWidth, v.videoHeight)); else aiFile.current?.click(); };
  const shoot = () => read(() => {
    const v = video.current!, b = box.current!.getBoundingClientRect(), a = aim.current!.getBoundingClientRect();
    const k = Math.max(b.width / v.videoWidth, b.height / v.videoHeight) * (hw ? 1 : zoom); // screen px per video px
    const cx = v.videoWidth / 2 + (a.left + a.width / 2 - (b.left + b.width / 2)) / k, cy = v.videoHeight / 2 + (a.top + a.height / 2 - (b.top + b.height / 2)) / k;
    const w = Math.min(v.videoWidth, a.width / k), h = Math.min(v.videoHeight, a.height / k);
    return toCanvas(v, Math.max(0, cx - w / 2), Math.max(0, cy - h / 2), w, h);
  });

  const live = cam === 'live';
  const e = found && editionOf(found.d), bad = found ? priceError(found.d) : undefined;
  const pass = () => { setFound(null); setSnap(''); };
  const save = async () => { if (!found || saving) return; setSaving(true); if (await buyDraft(found.d)) { if (alive.current) pass(); } if (alive.current) setSaving(false); };
  const details = () => found && openReference(found.d, { facts: found.facts, others: found.others, raw: found.raw, unsure: found.unsure, onChange: (d) => setFound((f) => f && { ...f, d }), onSaved: pass });
  const max = hw ? Math.min(5, caps.zoom!.max / Math.max(1, caps.zoom!.min)) : 3;
  return (
    <div className="scan">
      <header className="scan-h"><h1>ThriftScan Offline</h1><LocalPill /></header>
      <div className="scan-t">
        <button className="sq" aria-label="Search by name" onClick={() => openSearch()}><Search size={19} /></button>
        <button className="sq" aria-label="Light" aria-pressed={torch} disabled={!live || !caps.torch} onClick={() => void setLight(!torch)}><Flashlight size={19} /></button>
        <label className="zoom"><span>1x</span><input type="range" min={1} max={max} step={0.1} value={zoom} disabled={!live} aria-label="Zoom" style={{ '--p': `${((zoom - 1) / (max - 1)) * 100}%` } as CSSProperties} onChange={(ev) => changeZoom(Number(ev.target.value))} /><span>{Math.round(max)}x</span></label>
        <button className="sq rail-hide" aria-label="Settings" onClick={() => goTab('settings')}><SlidersHorizontal size={19} /></button>
      </div>
      <div className={`finder ${found && !live && !snap ? 'idle' : ''}`} ref={box}>
        {snap && !live && (found || busy || asking) && <img className={`snap ${asking ? 'whole' : ''}`} src={snap} alt={asking ? 'The photo being searched' : ''} />}
        {asking && <Waiting />}
        <video ref={video} playsInline muted aria-hidden="true" style={{ transform: hw ? undefined : `scale(${zoom})`, opacity: live ? 1 : 0 }} />
        <div className={`aim ${live ? '' : 'off'} ${asking ? 'gone' : ''} ${busy ? 'busy' : ''}`} ref={aim}><i /><i /><i /><i /></div>
        {!live && !found && !asking && !(busy && snap) && <div className="cam-msg"><h2>{MSG[cam][0]}</h2><p>{MSG[cam][1]}</p>{cam !== 'starting' && cam !== 'none' && <button className="btn tint" onClick={() => void start()}><Camera size={18} />{cam === 'denied' ? 'Try again' : 'Open camera'}</button>}</div>}
        {live && !found && <p className="aim-tip" aria-live="polite">{busy ? 'Reading the tag' : 'Fit the brand name inside the box'}</p>}
      </div>
      {found && e ? <div className="match" role="region" aria-label="Match found">
        <div className="match-c">
          <h2 className="caps">Match found: {found.d.brand.name}{!found.d.brand.listed && <span> ({e.name})</span>}</h2>
          {found.d.brand.listed ? <span className="tag t-common">Not rated yet</span> : <TierTag tier={e.tier} full />}
          <label className="edsel"><span>Edition:</span><select aria-label="Edition" value={found.d.editionId} onChange={(ev) => setFound({ ...found, d: { ...found.d, editionId: ev.target.value } })}>{found.d.brand.editions.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
          <div className="money"><span>Est. Resale: <b className="num">{resale(e)}</b></span><label>Thrift Price: ₱<input inputMode="decimal" aria-label="Price paid (₱)" placeholder="0" value={found.d.paid} aria-invalid={!!bad} onChange={(ev) => setFound({ ...found, d: { ...found.d, paid: ev.target.value } })} /></label></div>
          {bad && <small className="err">{bad}</small>}
          <p className="muted">{found.unsure && <b>Close match, check the spelling. </b>}Legit Check: {e.clue}</p>
          <div className="two uneven">{found.d.cat !== 'accessory' && <button className="btn line" onClick={() => openFit(found.d.cat)}><Ruler size={16} />Will it fit?</button>}<button className="btn line" onClick={details}>Full legit check<ChevronRight size={15} /></button></div>
          <p className="shopline"><MapPin size={16} /><span className="grow clip">{active?.store?.name ?? (active ? 'Shop pending' : 'No shop set')}</span><small>{active?.store ? 'Active visit' : settings?.useLocation ? 'GPS checks on Sure Buy' : 'GPS off'}</small></p>
        </div>
        <button className="btn main big" disabled={saving || !!bad} onClick={() => void save()}><Star size={18} fill="currentColor" /><span><span className="caps">Sure Buy</span> (Save to Daily Collection)</span></button>
        <div className="two uneven"><button className="btn soft" onClick={chooseShopNow}>Change Shop / Store Picker</button><button className="btn soft" onClick={pass}>Pass / Next Scan</button></div>
      </div> : asking ? <div className="scan-act"><button className="btn soft" onClick={() => quit.current?.abort()}>Cancel</button></div> : <div className="scan-act">
        <p className="shopline"><MapPin size={16} /><button className="grow clip" onClick={chooseShopNow}>{active?.store?.name ?? (active ? 'Shop pending' : 'Set the shop you are in')}</button>{active?.store && <button className="link" onClick={() => void endVisit().then(() => notify('Visit ended'))}>Leave</button>}</p>
        <button className="btn main big" disabled={!live || busy} onClick={() => void shoot()}><ScanBarcode size={22} />{busy ? 'Reading' : 'Scan Tag'}</button>
        <div className="two"><button className="btn soft" disabled={busy} onClick={() => file.current?.click()}><ImageUp size={18} />Use a Photo</button><button className="btn soft" onClick={() => openSearch()}><Search size={18} />Manual Search</button></div>
        <button className="btn tint" disabled={busy} onClick={askNow}><Sparkles size={17} />AI Search (online)</button>
      </div>}
      <input ref={aiFile} type="file" accept="image/*" hidden aria-label="Photo for AI search" onChange={(ev) => { const f = ev.target.files?.[0]; ev.target.value = ''; if (f) void ask(() => fileToCanvas(f)); }} />
      <input ref={file} type="file" accept="image/*" hidden aria-label="Photo of a tag" onChange={(ev) => { const f = ev.target.files?.[0]; ev.target.value = ''; if (f) void read(() => fileToCanvas(f), true); }} />
    </div>
  );
}
