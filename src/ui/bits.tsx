import { useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { Minus, Plus } from 'lucide-react';
import { TIER_LABEL, type Tier } from '../lib/types';

export const TierTag = ({ tier }: { tier: Tier }) => <span className={`tag t-${tier.toLowerCase()}`}>{TIER_LABEL[tier]}</span>;

export function Page({ title, sub, actions, children }: { title: string; sub?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  return (
    <>
      <header className="bar"><div className="bar-in"><div className="min-w-0"><h1>{title}</h1>{sub && <p>{sub}</p>}</div>{actions && <div className="bar-act">{actions}</div>}</div></header>
      <div className="page">{children}</div>
    </>
  );
}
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
export function Segments<T extends string>({ label, value, options, onPick }: { label: string; value: T; options: readonly { value: T; label: string }[]; onPick: (v: T) => void }) {
  return (
    <div className="segs" role="group" aria-label={label}>
      {options.map((o) => <button type="button" key={o.value} aria-pressed={o.value === value} onClick={() => onPick(o.value)}>{o.label}</button>)}
    </div>
  );
}
export function Stepper({ label, how, unit, value, min, max, step, onChange }: { label: string; how: string; unit: string; value: number; min: number; max: number; step: number; onChange: (n: number) => void }) {
  const id = useId();
  const to = (n: number) => onChange(Math.min(max, Math.max(min, Math.round(n / step) * step)));
  return (
    <div className="stepper">
      <div className="min-w-0"><label htmlFor={id}>{label}</label><small>{how}</small></div>
      <div className="step-ctl">
        <button type="button" aria-label={`Less ${label.toLowerCase()}`} disabled={value <= min} onClick={() => to(value - step)}><Minus size={18} /></button>
        <input id={id} key={value} inputMode="decimal" defaultValue={value} aria-label={`${label} in ${unit}`}
          onBlur={(e) => { const n = Number(e.target.value); if (e.target.value.trim() && Number.isFinite(n)) to(n); e.target.value = String(value); }}
          onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
        <span>{unit}</span>
        <button type="button" aria-label={`More ${label.toLowerCase()}`} disabled={value >= max} onClick={() => to(value + step)}><Plus size={18} /></button>
      </div>
    </div>
  );
}
export const Switch = ({ label, hint, on, onChange }: { label: string; hint: string; on: boolean; onChange: (b: boolean) => void }) => (
  <label className="switch"><span className="min-w-0"><b>{label}</b><small>{hint}</small></span>
    <input type="checkbox" role="switch" checked={on} onChange={(e) => onChange(e.target.checked)} /></label>
);
