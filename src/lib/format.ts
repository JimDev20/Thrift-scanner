const nf = new Intl.NumberFormat('en-PH', { maximumFractionDigits: 0 });
export const peso = (n: number) => `${n < 0 ? '−' : ''}₱${nf.format(Math.abs(Math.round(n)))}`;
export const pesoRange = (a: number, b: number) => (a === b ? peso(a) : `${peso(a)} – ${nf.format(b)}`);
export const plural = (n: number, one: string, many = one + 's') => `${nf.format(n)} ${n === 1 ? one : many}`;

const p2 = (n: number) => String(n).padStart(2, '0');
/** Local calendar day. Never toISOString: that is UTC and flips the day in the Philippines before 8 AM. */
export const dayKey = (t: number | Date = Date.now()) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
};
export const dayDate = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y!, m! - 1, d!);
};
export const shiftDay = (key: string, n: number) => {
  const d = dayDate(key);
  d.setDate(d.getDate() + n);
  return dayKey(d);
};
export const dayLabel = (key: string, today = dayKey()) => {
  if (key === today) return 'Today';
  if (key === shiftDay(today, -1)) return 'Yesterday';
  const d = dayDate(key);
  return d.toLocaleDateString('en-PH', {
    weekday: 'short', month: 'short', day: 'numeric', ...(d.getFullYear() !== dayDate(today).getFullYear() ? { year: 'numeric' } : {}),
  });
};
export const duration = (ms: number) => { const m = Math.round(ms / 60_000); return m < 1 ? 'Just in' : m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ''}`; };
export const clock = (t: number) => new Date(t).toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit' });
/** Parses a money or measurement field. Blank or invalid gives null. */
export const num = (s: string): number | null => {
  const v = s.replace(/[₱,\s]/g, '');
  if (!/^\d*\.?\d+$|^\d+\.$/.test(v)) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

/** A price range, or a plain statement that we have none. */
export const resale = (x: { low: number; high: number }) => (x.high > 0 ? pesoRange(x.low, x.high) : 'no price yet');
