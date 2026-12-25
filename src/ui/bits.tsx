import { useId, type CSSProperties, type InputHTMLAttributes, type ReactNode } from 'react';
import { Minus, Plus, WifiOff } from 'lucide-react';
import { TIER_GRADE, TIER_LABEL, type Tier } from '../lib/types';

/** The app's mark: a swing tag with the scan line running through it. */
export const Mark = ({ size = 22 }: { size?: number }) => <svg className="mark" width={size} height={size} viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><path fillRule="evenodd" d="M12 1h8l5 5v6.500H7V6zM16 4a2.100 2.100 0 1 0 0 4.200a2.100 2.100 0 0 0 0-4.200z" /><path d="M1 15.500h30V19H1zM7 22h18v9H7z" /></svg>;
/** Rarity label. The full form adds the grade, as in "Mythic S-Tier". */
export const TierTag = ({ tier, full, grade }: { tier: Tier; full?: boolean; grade?: boolean }) => (
  <span className={`tag t-${tier.toLowerCase()}`}>{TIER_LABEL[tier]}{full || grade ? <small>{TIER_GRADE[tier]}</small> : null}</span>
);
export const LocalPill = () => <span className="local"><WifiOff size={14} aria-hidden="true" />Works offline</span>;

export function Page({ title, sub, actions, tabs, children }: { title: ReactNode; sub?: ReactNode; actions?: ReactNode; tabs?: ReactNode; children: ReactNode }) {
  return (
    <>
      <header className="bar"><div className="bar-in"><div className="grow"><h1>{title}</h1>{sub && <p>{sub}</p>}</div>{actions && <div className="bar-act">{actions}</div>}</div></header>
      {tabs}
      <div className="page">{children}</div>
    </>
  );
}
export const Card = ({ title, icon, side, children, gold, id }: { title?: ReactNode; icon?: ReactNode; side?: ReactNode; children: ReactNode; gold?: boolean; id?: string }) => (
  <section className={`card ${gold ? 'gold' : ''}`} id={id}>{title && <div className="card-h">{icon}<h2>{title}</h2>{side}</div>}{children}</section>
);
export const Section = ({ title, side, children }: { title: string; side?: ReactNode; children: ReactNode }) => (
  <section className="sec"><div className="sec-h"><h2>{title}</h2>{side}</div>{children}</section>
);
export const Empty = ({ icon, title, text, children }: { icon?: ReactNode; title: string; text: string; children?: ReactNode }) => (
  <div className="empty">{icon}<h3>{title}</h3><p>{text}</p>{children}</div>
);

type FieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'> & { label: string; hint?: string | undefined; error?: string | undefined; onText: (v: string) => void };
export function Field({ label, hint, error, onText, ...p }: FieldProps) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} autoComplete="off" {...p} aria-invalid={!!error} aria-describedby={hint || error ? `${id}h` : undefined} onChange={(e) => onText(e.target.value)} />
      {(error || hint) && <small id={`${id}h`} className={error ? 'err' : ''}>{error || hint}</small>}
    </div>
  );
}
export function Pick<T extends string>({ label, value, options, onPick }: { label: string; value: T; options: readonly { value: T; label: string }[]; onPick: (v: T) => void }) {
  const id = useId();
  return (
    <div className="field"><label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(e) => onPick(e.target.value as T)}>{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></div>
  );
}
export function Chips<T extends string>({ label, value, options, onPick }: { label: string; value: T; options: readonly { value: T; label: string }[]; onPick: (v: T) => void }) {
  return (
    <div className="chips" role="group" aria-label={label}>
      {options.map((o) => <button type="button" key={o.value} className="chip" aria-pressed={o.value === value} onClick={() => onPick(o.value)}>{o.label}</button>)}
    </div>
  );
}
export function Segments<T extends string>({ label, value, options, onPick }: { label: string; value: T; options: readonly { value: T; label: ReactNode }[]; onPick: (v: T) => void }) {
  return (
    <div className="segs" role="group" aria-label={label}>
      {options.map((o) => <button type="button" key={o.value} aria-pressed={o.value === value} onClick={() => onPick(o.value)}>{o.label}</button>)}
    </div>
  );
}
export function Stepper({ label, how, unit, alt, value, min, max, step, slide, onChange }: { label: string; how: string; unit: string; alt: string; value: number; min: number; max: number; step: number; slide?: boolean; onChange: (n: number) => void }) {
  const id = useId();
  const to = (n: number) => onChange(Math.min(max, Math.max(min, Math.round(n / step) * step)));
  return (
    <div className="stepper">
      <label htmlFor={id}>{label} ({unit})</label>
      <div className="step-ctl">
        <button type="button" aria-label={`Less ${label.toLowerCase()}`} disabled={value <= min} onClick={() => to(value - step)}><Minus size={18} /></button>
        <div className="step-val"><input id={id} key={value} inputMode="decimal" defaultValue={value} aria-label={`${label} in ${unit}`} aria-describedby={`${id}h`}
          onBlur={(e) => { const n = Number(e.target.value); if (e.target.value.trim() && Number.isFinite(n)) to(n); e.target.value = String(value); }}
          onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} /></div>
        <button type="button" aria-label={`More ${label.toLowerCase()}`} disabled={value >= max} onClick={() => to(value + step)}><Plus size={18} /></button>
      </div>
      {slide && <input type="range" aria-label={`${label} slider`} min={min} max={max} step={step} value={value} style={{ '--p': `${((value - min) / (max - min)) * 100}%` } as CSSProperties} onChange={(e) => to(Number(e.target.value))} />}
      <small id={`${id}h`}><b>{alt}</b><span>{how}</span></small>
    </div>
  );
}
export const Switch = ({ label, hint, on, onChange }: { label: string; hint: string; on: boolean; onChange: (b: boolean) => void }) => (
  <label className="switch"><span className="min-w-0"><b>{label}</b><small>{hint}</small></span>
    <input type="checkbox" role="switch" checked={on} onChange={(e) => onChange(e.target.checked)} /></label>
);
