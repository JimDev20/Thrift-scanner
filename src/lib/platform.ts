import { Capacitor } from '@capacitor/core';
import type { Fix } from './stores';

export const isNative = Capacitor.isNativePlatform();
export const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isInstalled = () => isNative || matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

export function getFix(timeout = 8000): Promise<Fix | null> {
  return new Promise((done) => {
    if (!navigator.geolocation) return done(null);
    // Some phones never call back when the prompt is ignored, so keep our own limit.
    const t = setTimeout(() => done(null), timeout + 1500);
    const end = (f: Fix | null) => { clearTimeout(t); done(f); };
    navigator.geolocation.getCurrentPosition(
      (p) => end({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }),
      () => end(null), { enableHighAccuracy: true, timeout, maximumAge: 5_000 });
  });
}

/** Hands a text file to the user: share sheet in the Android app, download in a browser. */
export async function saveFile(name: string, text: string): Promise<void> {
  if (isNative) {
    const [{ Filesystem, Directory, Encoding }, { Share }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')]);
    const { uri } = await Filesystem.writeFile({ path: name, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
    try { await Share.share({ title: name, files: [uri] }); } catch (e) { if (!/cancel/i.test(String(e))) throw e; }
    return;
  }
  const file = new File([text], name, { type: 'application/json' });
  if (isIOS && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(file);
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** Asks the browser not to clear our data when the phone runs low on space. */
export const keepStorage = async () => { try { return (await navigator.storage?.persist?.()) ?? false; } catch { return false; } };

interface InstallEvent extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> }
let installEvent: InstallEvent | null = null;
const subs = new Set<() => void>();
export const install = {
  get: () => installEvent,
  sub: (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; },
  run: async () => { const e = installEvent; if (!e) return; installEvent = null; await e.prompt(); await e.userChoice; subs.forEach((f) => f()); },
};
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvent = e as InstallEvent; subs.forEach((f) => f()); });

export function registerWorker(onUpdate: (apply: () => void) => void) {
  if (isNative || !import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('./sw.js').then((reg) => {
    const offer = (w: ServiceWorker) => onUpdate(() => {
      navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
      w.postMessage('activate');
    });
    if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w); });
    });
  }).catch(() => { /* still works online */ });
}
