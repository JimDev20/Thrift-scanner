/** Small drawings, made here so the app needs no picture files. */
const Box = ({ children }: { children: React.ReactNode }) => <svg className="art" viewBox="0 0 64 64" aria-hidden="true">{children}</svg>;
const PIN = 'M0 26C-11 13-15 7-15-2a15 15 0 0 1 30 0c0 9-4 15-15 28z';
const Pin = ({ x, y, k = 1, c, d }: { x: number; y: number; k?: number; c: string; d: string }) => <g transform={`translate(${x} ${y}) scale(${k})`}><path d={PIN} fill={c} /><path d="M0-17a15 15 0 0 1 15 15c0 9-4 15-15 28z" fill={d} /><circle cy="-2" r="6" fill="#17181c" /></g>;

export const ScanCam = ({ size = 26 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 7V4a2 2 0 0 1 2-2h3M17 2h3a2 2 0 0 1 2 2v3M22 17v3a2 2 0 0 1-2 2h-3M7 22H4a2 2 0 0 1-2-2v-3" /><path d="M7 9h2l1-1.500h4L15 9h2v7H7z" /><circle cx="12" cy="12.300" r="1.700" /></svg>
);
export const ART = {
  scan: <Box><g fill="none" stroke="#ffb800" strokeWidth="4" strokeLinecap="round"><path d="M6 18V8h10M48 8h10v10M58 46v10H48M16 56H6V46" /></g><path d="M16 24h8l4-6h9l4 6h7a3 3 0 0 1 3 3v19a3 3 0 0 1-3 3H16a3 3 0 0 1-3-3V27a3 3 0 0 1 3-3z" fill="#7d838f" /><path d="M13 30h38v4H13z" fill="#5b606b" /><circle cx="32" cy="36" r="10" fill="#c9ced8" /><circle cx="32" cy="36" r="7" fill="#262b35" /><circle cx="29.500" cy="33.500" r="2" fill="#8fb4e8" /></Box>,
  buy: <Box><path d="M27 26h28l3 32H24z" fill="#f2a31b" /><path d="M41 26h14l3 32H41z" fill="#d98608" /><path d="M34 31v-7a7 7 0 0 1 14 0v7" fill="none" stroke="#6d4204" strokeWidth="3" strokeLinecap="round" /><Pin x={18} y={21} k={0.86} c="#ef5a4c" d="#cf3b30" /><circle cx="51" cy="51" r="10" fill="#2fb573" stroke="#17181c" strokeWidth="2" /><path d="M46 51l4 4 7-8" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></Box>,
  rare: <Box><path d="M27 5l7 14 15 2-11 11 3 15-14-7-14 7 3-15L5 21l15-2z" fill="#ffc21f" /><path d="M27 5v35l-14 7 3-15L5 21l15-2z" fill="#ffd95e" /><path d="M38 38l7-3q4 4 8 0l7 3 3 8-5 2v12H40V48l-5-2z" fill="#4e8fe0" /><path d="M49 37q2 0 4-2l7 3 3 8-5 2v12h-9z" fill="#3472c2" /><path d="M52 8v8M48 12h8M8 48v6M5 51h6" stroke="#ffd95e" strokeWidth="2" strokeLinecap="round" /></Box>,
  map: <Box><ellipse cx="32" cy="55" rx="17" ry="5" fill="none" stroke="#ffb800" strokeWidth="2" opacity=".55" /><ellipse cx="32" cy="55" rx="9" ry="2.600" fill="#ffb800" opacity=".45" /><circle cx="32" cy="25" r="23" fill="#ffb800" opacity=".16" /><Pin x={32} y={28} k={1.04} c="#ffc637" d="#f0a400" /></Box>,
  days: <Box><rect x="7" y="11" width="50" height="46" rx="5" fill="#eceef2" /><path d="M7 24V16a5 5 0 0 1 5-5h40a5 5 0 0 1 5 5v8z" fill="#ee6a4d" /><path d="M18 6v9M46 6v9" stroke="#c9ced8" strokeWidth="4" strokeLinecap="round" />{[0, 1, 2].flatMap((r) => [0, 1, 2, 3].map((c) => <rect key={`${r}${c}`} x={12 + c * 10.500} y={29 + r * 9} width="8" height="6.500" rx="1.200" fill={['#8fd9b0', '#33b777', '#f3b631', '#33b777', '#c5cad3', '#8fd9b0', '#33b777', '#f3b631', '#ee8a5d', '#c5cad3', '#8fd9b0', '#33b777'][r * 4 + c]} />))}</Box>,
  wait: <Box><path d="M9 7h32v5H9zM9 52h32v5H9z" fill="#a5672c" /><path d="M13 12h24q0 12-9 20 9 8 9 20H13q0-12 9-20-9-8-9-20z" fill="#dfe7ef" opacity=".9" /><path d="M16 21h18q-3 6-9 11-6-5-9-11zM25 38q8 5 9 14H16q1-9 9-14z" fill="#f5b52a" /><Pin x={49} y={37} k={0.78} c="#ef5a4c" d="#cf3b30" /></Box>,
};

/** A plain woven label with the brand's name in type. It is a drawing, not the real logo. */
export const TagArt = ({ name, foot, big }: { name: string; foot?: string | undefined; big?: boolean }) => (
  <span className={`tagart ${big ? 'big' : ''}`} aria-hidden="true"><i><b style={{ fontSize: `${Math.min(big ? 26 : 19, (big ? 118 : 82) / Math.max(4, ...name.split(/\s+/).map((w) => w.length)))}px` }}>{name}</b>{foot && <small>{foot}</small>}</i></span>
);
