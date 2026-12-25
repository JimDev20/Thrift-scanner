import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { CheckCircle2, Download, KeyRound, Share, Smartphone, Trash2, Upload } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useSettings } from '../lib/hooks';
import { db, saveSettings, wipe } from '../lib/db';
import { exportAll, importBackup, parseBackup } from '../lib/backup';
import { install, isInstalled, isIOS, saveFile } from '../lib/platform';
import { ocrReady, prepareOffline } from '../lib/ocr';
import { dayKey, plural } from '../lib/format';
import { closeAll, closeSheet, goTab, notify, openSheet } from '../ui/nav';
import { Page, Section, Switch } from '../ui/bits';
import { openKey } from '../ui/ai';

export function OfflineStatus() {
  const [s, setS] = useState<'check' | 'ready' | 'busy' | 'missing'>('check');
  useEffect(() => { let on = true; void ocrReady().then((r) => on && setS(r ? 'ready' : 'missing')); return () => { on = false; }; }, []);
  const get = async () => { setS('busy'); try { setS((await prepareOffline()) ? 'ready' : 'missing'); } catch { setS('missing'); notify('Download did not finish. Check your connection and try again.'); } };
  if (s === 'check') return null;
  return s === 'ready' ? <p className="ok"><CheckCircle2 size={20} />Ready to scan with no signal</p>
    : <button className="btn soft" disabled={s === 'busy'} onClick={() => void get()}><Download size={18} />{s === 'busy' ? 'Downloading, about 7 MB' : 'Get scanning files, about 7 MB'}</button>;
}

function ConfirmWipe() {
  const [busy, setBusy] = useState(false);
  return <div className="stack"><p>This deletes every piece, shop, outfit, brand you added and your measurements from this phone. It cannot be undone. Export a backup first if you may want them again.</p>
    <button className="btn danger" disabled={busy} onClick={() => { setBusy(true); void wipe().then(() => closeAll(() => { goTab('scan'); notify('All data deleted'); })).catch(() => { setBusy(false); notify('Could not delete the data. Please try again.'); }); }}>Delete all data</button>
    <button className="btn soft" onClick={() => closeSheet()}>Keep my data</button></div>;
}

export function Settings() {
  const s = useSettings();
  const file = useRef<HTMLInputElement>(null);
  const canInstall = useSyncExternalStore(install.sub, install.get);
  const count = useLiveQuery(async () => ({ b: await db.buys.count(), s: await db.stores.count() }));
  if (!s) return <Page title="Settings">{null}</Page>;
  const doExport = async () => { try { await saveFile(`thriftscan-${dayKey()}.json`, JSON.stringify(await exportAll(), null, 1)); } catch { notify('The backup could not be saved. Please try again.'); } };
  const doImport = async (f: File) => {
    try {
      const b = parseBackup(await f.text());
      openSheet('Import backup?', <div className="stack"><p>{plural(b.buys.length, 'piece')}, {plural(b.stores.length, 'shop')} and {plural(b.outfits.length, 'saved outfit')} will be added to this phone. Records that are already here are updated, not doubled. Your measurements are replaced.</p>
        <button className="btn main" onClick={() => void importBackup(b).then(() => closeSheet(() => notify('Backup imported')), () => notify('The backup could not be imported. Nothing was changed.'))}>Import</button><button className="btn soft" onClick={() => closeSheet()}>Cancel</button></div>);
    } catch (e) { notify((e as Error).message, undefined, 7000); }
  };
  return (
    <Page title="Settings">
      <div className="grid2">
        <div>
          <Section title="Scanning"><OfflineStatus /><Switch label="Suggest the shop" hint="Uses your location only when you tap Sure Buy. It is never sent anywhere." on={s.useLocation} onChange={(useLocation) => void saveSettings({ useLocation })} /><Switch label="Outfit alert" hint="Tells you when a buy completes an outfit." on={s.outfitAlert} onChange={(outfitAlert) => void saveSettings({ outfitAlert })} /></Section>
          <Section title="AI search (online, optional)"><p className="muted">Names the brand and piece from a photo. It uses your own free Gemini key and sends that photo to Google. Everything else works offline.</p><button className="btn soft" onClick={() => openKey()}><KeyRound size={18} />AI search key</button></Section>
          {!isInstalled() && <Section title="Put it on your home screen">
            {canInstall ? <button className="btn main" onClick={() => void install.run()}><Smartphone size={18} />Install app</button>
              : <p className="muted">{isIOS ? <>In Safari, tap <Share size={16} className="inline" /> Share, then Add to Home Screen.</> : 'Open your browser menu and choose Install app or Add to Home screen.'}</p>}</Section>}
        </div>
        <Section title="Your data"><p className="muted">{count ? `${plural(count.b, 'piece')} and ${plural(count.s, 'shop')}, stored only on this phone.` : ''}</p>
          <div className="stack"><button className="btn soft" onClick={() => void doExport()}><Download size={18} />Export backup</button>
            <button className="btn soft" onClick={() => file.current?.click()}><Upload size={18} />Import backup</button>
            <input ref={file} type="file" accept=".json,application/json" hidden aria-label="Backup file" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void doImport(f); }} />
            <button className="btn quiet bad" onClick={() => openSheet('Delete all data?', <ConfirmWipe />)}><Trash2 size={18} />Delete all data</button></div></Section>
      </div>
      <p className="muted fine">ThriftScan Offline 1.5. Brand names belong to their owners. This app is not connected to them. It holds no brand photos or logos; clothes and labels are drawings. <a className="src" href="licenses.txt" target="_blank" rel="noopener">Open-source licences</a></p>
    </Page>
  );
}
