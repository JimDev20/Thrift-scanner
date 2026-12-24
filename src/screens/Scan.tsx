import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Flashlight, FlashlightOff, ImageUp, MapPin, Search, ZoomIn } from 'lucide-react';
import { useActive, useBrands } from '../lib/hooks';
import { endVisit } from '../lib/db';
import { fileToCanvas, scan, toCanvas } from '../lib/ocr';
import { readFacts } from '../lib/match';
import { chooseShopNow } from '../ui/shops';
import { openBrand, openSearch } from '../ui/items';
import { notify } from '../ui/nav';

type Cam = 'idle' | 'starting' | 'live' | 'denied' | 'none';
type Caps = MediaTrackCapabilities & { torch?: boolean; zoom?: { min: number; max: number; step?: number } };
const MSG: Record<Exclude<Cam, 'live'>, [string, string]> = {
  idle: ['Point at the tag', 'Neck tags, care labels and shoe tongues all work. Nothing leaves your phone.'],
  starting: ['Starting camera', 'Allow the camera if your phone asks.'],
  denied: ['Camera is blocked', 'Allow the camera for this app in your phone settings, or use a photo.'],
  none: ['No camera here', 'Use a photo of the tag, or search by name.'],
};

export function Scan({ paused }: { paused: boolean }) {
  const { index } = useBrands();
  const active = useActive();
  const video = useRef<HTMLVideoElement>(null), box = useRef<HTMLDivElement>(null), aim = useRef<HTMLDivElement>(null), file = useRef<HTMLInputElement>(null);
  const stream = useRef<MediaStream | null>(null), turn = useRef(0), alive = useRef(true);
  const [cam, setCam] = useState<Cam>('idle');
  const [caps, setCaps] = useState<Caps>({});
  const [torch, setTorch] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [busy, setBusy] = useState(false);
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
    const wake = () => navigator.permissions?.query({ name: 'camera' as PermissionName }).then((p) => { if (alive.current && p.state === 'granted' && !document.hidden && !stream.current) void start(); }).catch(() => {});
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
  const read = async (get: () => Promise<HTMLCanvasElement> | HTMLCanvasElement) => {
    if (busy) return;
    setBusy(true);
    try {
      const { text, matches } = await scan(await get(), index);
      if (!alive.current) return;
      const m = matches[0];
      if (m) openBrand(m.brand, { editionId: m.edition.id, facts: readFacts(text), others: matches.slice(1, 4), raw: text, unsure: m.score < 0.85 });
      else openSearch(text);
    } catch (e) {
      if (alive.current) notify((e as Error).message === 'unreadable' ? 'That photo could not be opened. Try another one.' : 'Scanning files are not on this phone yet. Connect once, then try again.', { label: 'Search', run: () => openSearch() });
    } finally { if (alive.current) setBusy(false); }
  };
  const shoot = () => read(() => {
    const v = video.current!, b = box.current!.getBoundingClientRect(), a = aim.current!.getBoundingClientRect();
    const k = Math.max(b.width / v.videoWidth, b.height / v.videoHeight) * (hw ? 1 : zoom); // screen px per video px
    const cx = v.videoWidth / 2 + (a.left + a.width / 2 - (b.left + b.width / 2)) / k, cy = v.videoHeight / 2 + (a.top + a.height / 2 - (b.top + b.height / 2)) / k;
    const w = Math.min(v.videoWidth, a.width / k), h = Math.min(v.videoHeight, a.height / k);
    return toCanvas(v, Math.max(0, cx - w / 2), Math.max(0, cy - h / 2), w, h);
  });

  const live = cam === 'live';
  return (
    <div className="scan">
      <h1 className="sr">Scan a tag</h1>
      <div className="finder" ref={box}>
        <video ref={video} playsInline muted aria-hidden="true" style={{ transform: hw ? undefined : `scale(${zoom})`, opacity: live ? 1 : 0 }} />
        <button className="shop-pill" onClick={chooseShopNow}><MapPin size={16} /><span>{active?.store?.name ?? (active ? 'Shop pending' : 'Set shop')}</span></button>
        {active?.store && <button className="shop-end" onClick={() => void endVisit().then(() => notify('Visit ended'))}>Leave</button>}
        <div className={`aim ${live ? '' : 'off'} ${busy ? 'busy' : ''}`} ref={aim}><i /><i /><i /><i /></div>
        {!live && <div className="cam-msg"><h2>{MSG[cam][0]}</h2><p>{MSG[cam][1]}</p>{cam !== 'starting' && cam !== 'none' && <button className="btn light" onClick={() => void start()}><Camera size={18} />{cam === 'denied' ? 'Try again' : 'Open camera'}</button>}</div>}
        {live && <p className="aim-tip" aria-live="polite">{busy ? 'Reading the tag' : 'Fit the brand name inside the box'}</p>}
        {live && <div className="cam-tools">
          <label className="zoom"><ZoomIn size={18} /><input type="range" min={1} max={hw ? Math.min(5, caps.zoom!.max / Math.max(1, caps.zoom!.min)) : 4} step={0.1} value={zoom} aria-label="Zoom" onChange={(e) => changeZoom(Number(e.target.value))} /><span>{zoom.toFixed(1)}×</span></label>
          {caps.torch && <button className="round" aria-pressed={torch} aria-label="Light" onClick={() => void setLight(!torch)}>{torch ? <Flashlight size={20} /> : <FlashlightOff size={20} />}</button>}
        </div>}
      </div>
      <div className="scan-act">
        <button className="side" disabled={busy} onClick={() => file.current?.click()}><ImageUp size={22} /><span>Photo</span></button>
        <button className="shutter" disabled={!live || busy} onClick={() => void shoot()}>{busy ? 'Reading' : 'Scan tag'}</button>
        <button className="side" onClick={() => openSearch()}><Search size={22} /><span>Search</span></button>
        <input ref={file} type="file" accept="image/*" hidden aria-label="Photo of a tag" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void read(() => fileToCanvas(f)); }} />
      </div>
    </div>
  );
}
