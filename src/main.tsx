import { Component, StrictMode, useEffect, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { CircleHelp, Layers, ScanLine, Settings as Cog, ShoppingBag, Shirt, Store } from 'lucide-react';
import { App as Native } from '@capacitor/app';
import '@fontsource-variable/archivo/wdth.css';
import './app.css';
import { useSettings } from './lib/hooks';
import { exportAll } from './lib/backup';
import { isNative, registerWorker, saveFile } from './lib/platform';
import { ocrReady, prepareOffline } from './lib/ocr';
import { goTab, notify, Sheets, Toasts, useNav, type Tab } from './ui/nav';
import { Scan } from './screens/Scan';
import { Brands } from './screens/Brands';
import { Haul } from './screens/Haul';
import { Shops } from './screens/Shops';
import { Fit } from './screens/Fit';
import { Guide } from './screens/Guide';
import { Settings } from './screens/Settings';
import { Onboarding } from './screens/Onboarding';

const NAV: { id: Tab; label: string; icon: typeof Cog; more?: boolean }[] = [
  { id: 'scan', label: 'Scan', icon: ScanLine }, { id: 'brands', label: 'Brands', icon: Layers }, { id: 'haul', label: 'Haul', icon: ShoppingBag },
  { id: 'shops', label: 'Shops', icon: Store }, { id: 'fit', label: 'Fit', icon: Shirt }, { id: 'guide', label: 'Guide', icon: CircleHelp, more: true }, { id: 'settings', label: 'Settings', icon: Cog, more: true },
];

function App() {
  const settings = useSettings();
  const { tab, sheets } = useNav();
  const theme = settings?.theme ?? 'system';
  useEffect(() => { if (theme === 'system') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = theme; }, [theme]);
  const ready = settings?.onboarded;
  useEffect(() => {
    if (!ready) return;
    // Fetch the scanning files quietly once, unless the user is saving data.
    if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
    const t = setTimeout(() => void ocrReady().then((r) => (r ? true : prepareOffline())).catch(() => {}), 2500);
    return () => clearTimeout(t);
  }, [ready]);
  useEffect(() => { document.getElementById('main')?.scrollTo(0, 0); }, [tab]);
  if (!settings) return <div className="boot" />;
  const covered = sheets.some((s) => !s.closing);
  return (
    <>
      {settings.onboarded ? <div className="app" inert={covered}>
        <nav className="tabs" aria-label="Main">{NAV.map(({ id, label, icon: I, more }) => <button key={id} className={more ? 'more' : ''} aria-current={tab === id ? 'page' : undefined} onClick={() => goTab(id)}><I size={23} strokeWidth={tab === id ? 2.4 : 1.9} /><span>{label}</span></button>)}</nav>
        <main id="main" key={tab} className={tab === 'scan' ? 'm-scan' : ''}>
          {tab === 'scan' ? <Scan paused={covered} /> : tab === 'brands' ? <Brands /> : tab === 'haul' ? <Haul /> : tab === 'shops' ? <Shops /> : tab === 'fit' ? <Fit /> : tab === 'guide' ? <Guide /> : <Settings />}
        </main>
      </div> : <Onboarding settings={settings} />}
      <Sheets /><Toasts />
    </>
  );
}

class Guard extends Component<{ children: ReactNode }, { bad: boolean }> {
  override state = { bad: false };
  static getDerivedStateFromError() { return { bad: true }; }
  override render() {
    if (!this.state.bad) return this.props.children;
    return <main className="onb"><div className="onb-in"><h1>Something went wrong</h1><p>Your saved finds are safe on this phone. Restart the app to continue. If you use private browsing, open the app in a normal window: private windows can block storage.</p>
      <div className="onb-act"><button className="btn main big" onClick={() => { location.hash = ''; location.reload(); }}>Restart</button><button className="btn quiet" onClick={() => void exportAll().then((b) => saveFile('ukay-scout-backup.json', JSON.stringify(b))).catch(() => {})}>Export backup</button></div></div></main>;
  }
}
createRoot(document.getElementById('root')!).render(<StrictMode><Guard><App /></Guard></StrictMode>);
registerWorker((apply) => notify('A new version is ready', { label: 'Update', run: apply }, 0));
if (isNative) void Native.addListener('backButton', ({ canGoBack }) => { if (canGoBack) history.back(); else void Native.exitApp(); });
