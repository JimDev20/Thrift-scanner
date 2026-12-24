import { useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react';
import { ArrowLeft, WifiOff, X } from 'lucide-react';

/*
 * Tabs live in the URL hash and every open sheet is one history step, so the phone's
 * Back button closes the top sheet first, then returns to the previous tab.
 */
export const TABS = ['scan', 'rankings', 'analytics', 'fit', 'manual', 'settings'] as const;
export type Tab = (typeof TABS)[number];
interface Sheet { id: number; title: string; body: ReactNode; closing: boolean; full: boolean }
interface State { tab: Tab; sheets: Sheet[] }

const readTab = (): Tab => { const h = location.hash.slice(1) as Tab; return TABS.includes(h) ? h : 'scan'; };
let state: State = { tab: readTab(), sheets: [] };
let nextId = 1, leaving = false, after: (() => void) | null = null;
const subs = new Set<() => void>();
const set = (p: Partial<State>) => { state = { ...state, ...p }; subs.forEach((f) => f()); };
const open = () => state.sheets.filter((s) => !s.closing);
const depth = () => (history.state as { d?: number } | null)?.d ?? 0;
if (depth()) history.replaceState({ d: 0 }, '');

addEventListener('popstate', () => {
  const live = open(), keep = Math.min(depth(), live.length);
  if (depth() > live.length) history.replaceState({ d: live.length }, ''); // Forward cannot reopen a sheet
  const gone = new Set(live.slice(keep).map((s) => s.id));
  leaving = false;
  set({ tab: readTab(), sheets: state.sheets.map((s) => (gone.has(s.id) ? { ...s, closing: true } : s)) });
  if (gone.size) setTimeout(() => set({ sheets: state.sheets.filter((s) => !gone.has(s.id)) }), 220);
  const f = after; after = null; f?.();
});

/** `full` covers the screen and shows a Back arrow, for reference pages. */
export function openSheet(title: string, body: ReactNode, full = false) {
  const go = () => { history.pushState({ d: open().length + 1 }, ''); set({ sheets: [...state.sheets, { id: nextId++, title, body, closing: false, full }] }); };
  if (leaving) { const f = after; after = () => { f?.(); go(); }; } else go();
}
const leave = (n: number, then?: () => void) => {
  if (then) { const f = after; after = f ? () => { f(); then(); } : then; }
  if (leaving) return; // a second tap on Close must not go back twice
  if (n <= 0) { const f = after; after = null; f?.(); return; }
  leaving = true;
  history.go(-n);
};
export const closeSheet = (then?: () => void) => leave(Math.min(1, open().length), then);
export const closeAll = (then?: () => void) => leave(open().length, then);
export const goTab = (tab: Tab) => closeAll(() => {
  if (tab === state.tab) { document.getElementById('main')?.scrollTo({ top: 0, behavior: 'smooth' }); return; }
  history.pushState({ d: 0 }, '', `#${tab}`);
  set({ tab });
});
export const useNav = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => state);

function SheetView({ sheet, top }: { sheet: Sheet; top: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<number | null>(null);
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    const first = ref.current?.querySelector<HTMLElement>('[data-autofocus]') ?? ref.current;
    first?.focus({ preventScroll: true });
    return () => { if (back?.isConnected) back.focus({ preventScroll: true }); };
  }, []);
  return (
    <div className={`sheet-wrap ${sheet.closing ? 'closing' : ''} ${sheet.full ? 'full' : ''}`} inert={!top}>
      <div className="scrim" onClick={() => closeSheet()} />
      <div className="sheet" role="dialog" aria-modal={!sheet.full} aria-label={sheet.title} tabIndex={-1} ref={ref}>
        {sheet.full && <div className="strip"><span className="local"><WifiOff size={12} aria-hidden="true" />Offline mode • Local DB</span></div>}
        <header className="sheet-head"
          onPointerDown={(e) => { drag.current = e.clientY; }}
          onPointerUp={(e) => { if (drag.current !== null && e.clientY - drag.current > 60) closeSheet(); drag.current = null; }}
          onPointerCancel={() => { drag.current = null; }}>
          {sheet.full && <button className="icon-btn" aria-label="Back" onClick={() => closeSheet()}><ArrowLeft size={22} /></button>}
          <h2>{sheet.title}</h2>
          {!sheet.full && <button className="icon-btn" aria-label="Close" onClick={() => closeSheet()}><X size={20} /></button>}
        </header>
        <div className="sheet-body">{sheet.body}</div>
      </div>
    </div>
  );
}
export function Sheets() {
  const { sheets } = useNav();
  const live = sheets.filter((s) => !s.closing);
  const topId = live[live.length - 1]?.id;
  useEffect(() => {
    if (!topId) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') closeSheet(); };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [topId]);
  return <>{sheets.map((s) => <SheetView key={s.id} sheet={s} top={s.id === topId} />)}</>;
}

interface Toast { id: number; text: string; action?: { label: string; run: () => void } }
let toast: Toast | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const tsubs = new Set<() => void>();
const setToast = (t: Toast | null) => { toast = t; tsubs.forEach((f) => f()); };
export function notify(text: string, action?: Toast['action'], ms = action ? 7000 : 3500) {
  clearTimeout(timer);
  setToast({ id: nextId++, text, ...(action ? { action } : {}) });
  if (ms) timer = setTimeout(() => setToast(null), ms);
}
export function Toasts() {
  const t = useSyncExternalStore((f) => { tsubs.add(f); return () => { tsubs.delete(f); }; }, () => toast);
  return (
    <div className="toasts" role="status" aria-live="polite">
      {t && <div className="toast" key={t.id}><span>{t.text}</span>
        {t.action && <button onClick={() => { const a = t.action!; clearTimeout(timer); setToast(null); a.run(); }}>{t.action.label}</button>}</div>}
    </div>
  );
}
