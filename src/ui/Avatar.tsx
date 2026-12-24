import { useId } from 'react';
import type { Body, Photo } from '../lib/types';
import { place } from '../lib/cutout';
import type { BottomShape, Look, TopShape } from '../lib/fit';

export interface Worn {
  top?: { color: string; shape: TopShape; ease?: number }; outer?: { color: string; ease?: number; long?: boolean };
  bottom?: { color: string; shape: BottomShape; ease?: number }; shoes?: { color: string; shape: string }; extras?: Look['extras'];
}
const SKIN = '#cfc8bb', r1 = (n: number) => Math.round(n * 10) / 10;

/** Faceless figure drawn from real measurements. One unit is one centimetre. */
export function Avatar({ body, worn = {}, photos = [] }: { body: Body; worn?: Worn; photos?: Photo[] }) {
  const id = useId().replace(/[^a-z0-9]/gi, '');
  const H = body.height, girl = body.kind === 'girl', C = 60;
  const bmi = body.weight / (H / 100) ** 2, soft = Math.max(-1.2, Math.min(3.5, (bmi - 21.5) * 0.18));
  const headH = H * 0.13, headW = headH * 0.37;
  const ys = H * 0.182, yc = H * 0.28, yw = H * 0.385, yh = H * 0.49, crotch = Math.min(H * 0.6, Math.max(H * 0.49, H - body.inseam - 7)), floor = H, ankle = H - 7;
  const sh = body.shoulder / 2, ch = body.chest * 0.178, wa = body.waist * 0.178, hi = body.hips * 0.183;
  const arm = 3.6 + soft * 0.6, handX = Math.max(sh, hi) + 5.5, handY = H * 0.52, elX = (sh + handX) / 2 + 1.2, elY = H * 0.355;
  const legX = hi * 0.52, footX = hi * 0.42 + 1.5, thigh = hi * 0.5, knee = Math.max(4.4, thigh * 0.62), calf = Math.max(3.4, thigh * 0.46), yk = crotch + (ankle - crotch) * 0.5;
  const P = (s: TemplateStringsArray, ...n: number[]) => s.reduce((t, x, i) => t + x + (i < n.length ? r1(n[i]!) : ''), '');

  /** A torso block that widens each body line by `e` and ends at `yEnd`. */
  const torso = (e: number, yEnd: number, neck: number, drop = 0) => {
    const s = sh + 0.6 + drop, c = Math.max(ch + e, sh - 1.5 + e * 0.5), w = Math.max(wa + e, c * (e > 2.4 ? 0.97 : 0.84)), b = yEnd > yw + 4 ? Math.max(hi + 0.5 + e * 0.35, w) : w;
    const L = (x: number) => C - x, R = (x: number) => C + x;
    return P`M${L(neck)} ${ys - 3.2}C${L(s * 0.7)} ${ys - 1.8} ${L(s)} ${ys - 1} ${L(s)} ${ys + 2.5}L${L(c)} ${yc}C${L(c)} ${yc + 6} ${L(w)} ${yw - 5} ${L(w)} ${yw}C${L(w)} ${yw + 6} ${L(b)} ${yEnd - 5} ${L(b)} ${yEnd}`
      + P`L${R(b)} ${yEnd}C${R(b)} ${yEnd - 5} ${R(w)} ${yw + 6} ${R(w)} ${yw}C${R(w)} ${yw - 5} ${R(c)} ${yc + 6} ${R(c)} ${yc}L${R(s)} ${ys + 2.5}C${R(s)} ${ys - 1} ${R(s * 0.7)} ${ys - 1.8} ${R(neck)} ${ys - 3.2}Z`;
  };
  const armLine = (side: 1 | -1, to: number) => {
    const x0 = C + side * (sh - arm * 0.7), y0 = ys + 3.2, ex = C + side * elX, hx = C + side * handX;
    if (to <= 1) return P`M${x0} ${y0}L${x0 + (ex - x0) * to} ${y0 + (elY - y0) * to}`;
    return P`M${x0} ${y0}L${ex} ${elY}L${ex + (hx - ex) * (to - 1)} ${elY + (handY - elY) * (to - 1)}`;
  };
  const sleeves = (to: number, w: number, color: string) => ([-1, 1] as const).map((s) => (
    <g key={s}><path d={armLine(s, to)} fill="none" stroke={color} strokeWidth={r1(w)} strokeLinejoin="round" />{s === 1 && <path d={armLine(s, to)} fill="none" stroke="#000" strokeOpacity=".13" strokeWidth={r1(w)} strokeLinejoin="round" />}</g>));
  const shade = (d: string, key: string) => <><clipPath id={`${id}${key}`}><path d={d} /></clipPath><rect x={C + 2} y={0} width={60} height={H} fill="#000" opacity=".13" clipPath={`url(#${id}${key})`} /></>;

  const { top, outer, bottom, shoes, extras = [] } = worn;
  const extra = (n: string) => extras.find((x) => x.shape === n)?.color;
  const be = (bottom?.ease ?? 4) / 2 * 0.36;
  const waistY = yw + 5;
  const trouser = (hem: number, hemW: number, kneeW: number) => {
    const o = Math.max(hi + 0.8 + be * 0.4, wa + 1), w = Math.max(wa + 0.8 + be, hi * 0.78);
    const leg = (s: 1 | -1) => { const X = (n: number) => C + s * n; const f = footX + 0.4;
      return P`M${C} ${waistY}L${X(w)} ${waistY}C${X(w)} ${waistY + 4} ${X(o)} ${yh - 5} ${X(o)} ${yh}L${X(Math.min(o + 1, f + kneeW))} ${Math.min(yk, hem)}L${X(f + hemW)} ${hem}L${X(Math.max(0.6, f - hemW))} ${hem}L${X(Math.max(0.6, f - kneeW))} ${Math.min(yk, hem - 1)}L${X(0.4)} ${crotch + 2}L${C} ${crotch + 1}Z`; };
    return leg(-1) + leg(1);
  };
  const bottomPath = !bottom ? '' : bottom.shape === 'skirt'
    ? P`M${C - wa - 1} ${waistY}C${C - hi - 1} ${yh - 4} ${C - hi - 3} ${yh} ${C - hi - 8} ${yk + 10}Q${C} ${yk + 14} ${C + hi + 8} ${yk + 10}C${C + hi + 3} ${yh} ${C + hi + 1} ${yh - 4} ${C + wa + 1} ${waistY}Z`
    : bottom.shape === 'shorts' ? trouser(yk - 5, thigh * 0.95 + 1, thigh * 0.95 + 1)
      : bottom.shape === 'wide' ? trouser(floor - 4, calf * 2.1 + be, knee * 1.5 + be) : trouser(floor - 5.5, calf * 1.35 + be * 0.6, knee * 1.15 + be * 0.7);
  const te = Math.max(0.4, (top?.ease ?? (top?.shape === 'tank' ? 2 : top?.shape === 'sweat' ? 18 : 11)) * 0.17), topEnd = yh - (girl ? 3 : 0) + Math.min(3, te * 0.8);
  const oe = Math.max(te + 0.8, (outer?.ease ?? 20) * 0.17), outEnd = outer?.long ? yk - 2 : yh + 3;
  const topPath = top ? torso(te, topEnd, 5.2, te * 0.35) : '', outPath = outer ? torso(oe, outEnd, 5.6, oe * 0.35) : '';
  const long = top?.shape === 'sweat';
  // Trousers go under tops, tops under jackets, whatever order they were picked in.
  const layer = { footwear: 0, bottom: 1, top: 2, dress: 3, outer: 4, accessory: 5 };
  const put = [...photos].sort((a, b) => layer[a.cat] - layer[b.cat]).map((p) => ({ p, at: place(p, p.cat, body) }));
  const side = Math.max(44, ...put.map(({ at }) => Math.max(C - at.x, at.x + at.w - C) + 2)), foot = Math.max(H + 6, ...put.map(({ at }) => at.y + at.h + 2));
  return (
    <svg className="avatar" viewBox={`${r1(C - side)} -6 ${r1(side * 2)} ${r1(foot + 6)}`} role="img" aria-label={`${girl ? 'Girl' : 'Boy'} avatar, ${H} cm tall`}>
      <ellipse cx={C} cy={floor - 0.5} rx={hi + 14} ry={3} fill="#000" opacity=".16" />
      {([-1, 1] as const).map((s) => <g key={s}>
        <path d={P`M${C + s * hi} ${yh}C${C + s * hi} ${crotch + 8} ${C + s * (footX + knee)} ${yk - 8} ${C + s * (footX + knee)} ${yk}C${C + s * (footX + knee * 1.02)} ${yk + 10} ${C + s * (footX + calf * 0.8)} ${ankle - 8} ${C + s * (footX + calf * 0.7)} ${ankle + 2}L${C + s * (footX - calf * 0.7)} ${ankle + 2}C${C + s * (footX - calf * 0.9)} ${yk + 12} ${C + s * (footX - knee * 0.8)} ${yk} ${C + s * 0.5} ${crotch + 1}L${C} ${yh}Z`} fill={SKIN} />
        <path d={armLine(s, 2)} fill="none" stroke={SKIN} strokeWidth={r1(arm * 2)} strokeLinecap="round" strokeLinejoin="round" />
        <ellipse cx={r1(C + s * handX)} cy={r1(handY + 3)} rx={r1(arm * 0.95)} ry={r1(arm * 1.5)} fill={SKIN} /></g>)}
      <rect x={r1(C - headW * 0.52)} y={r1(headH * 0.8)} width={r1(headW * 1.04)} height={r1(ys - headH * 0.8)} fill="#b0a99c" />
      <path d={torso(0, yh + 1, 4.4)} fill={SKIN} /><path d={P`M${C - hi} ${yh}L${C + hi} ${yh}L${C + legX} ${crotch}L${C - legX} ${crotch}Z`} fill={SKIN} />
      {!top && <path d={torso(0.3, yh - 6, 5, -1)} fill="#8e9097" />}
      {!bottom && <path d={trouser(crotch + 9, thigh * 0.9, thigh * 0.9)} fill="#6d7078" />}
      <ellipse cx={C} cy={r1(headH / 2)} rx={r1(headW)} ry={r1(headH / 2)} fill={SKIN} />
      <path d={P`M${C} 0A${headW} ${headH / 2} 0 0 1 ${C} ${headH}Z`} fill="#000" opacity=".12" />
      {shoes && ([-1, 1] as const).map((s) => { const x = C + s * (footX + 0.6), l = body.foot * 0.2, tall = shoes.shape === 'boot' ? 15 : shoes.shape === 'sneaker' ? 7.5 : 5; return <g key={s}>
        <path d={P`M${x - calf * 0.95} ${floor - tall}L${x + calf * 0.95} ${floor - tall}L${x + calf} ${floor - 4}Q${x + s * 1.5 + l} ${floor - 3} ${x + s * 1.5 + l} ${floor - 0.5}L${x + s * 1.5 - l} ${floor - 0.5}Q${x + s * 1.5 - l} ${floor - 3} ${x - calf} ${floor - 4}Z`} fill={shoes.color} />
        <rect x={r1(x + s * 1.5 - l - 0.3)} y={floor - 1.8} width={r1(l * 2 + 0.6)} height={1.8} rx=".7" fill={shoes.shape === 'sneaker' ? '#f4f3ee' : '#1c1a1a'} /></g>; })}
      {bottom && <><path d={bottomPath} fill={bottom.color} />{shade(bottomPath, 'b')}{bottom.shape !== 'skirt' && <path d={P`M${C} ${waistY}V${crotch}`} stroke="#000" strokeOpacity=".25" strokeWidth=".7" />}</>}
      {top && <><path d={topPath} fill={top.color} />{shade(topPath, 't')}{top.shape !== 'tank' && sleeves(long ? 1.93 : 0.72, arm * 2 + 2 + te * 1.1, top.color)}
        {(top.shape === 'shirt' || top.shape === 'polo') ? <><path d={P`M${C - 5.4} ${ys - 3.4}L${C} ${ys + 6}L${C + 5.4} ${ys - 3.4}Z`} fill={SKIN} /><path d={P`M${C - 5.6} ${ys - 3.6}L${C - 7} ${ys + 3}L${C} ${ys + 6}L${C + 7} ${ys + 3}L${C + 5.6} ${ys - 3.6}L${C} ${ys + 4}Z`} fill={top.color} stroke="#000" strokeOpacity=".22" strokeWidth=".5" />
          <path d={P`M${C} ${ys + 6}V${top.shape === 'polo' ? yc : topEnd}`} stroke="#000" strokeOpacity=".28" strokeWidth=".6" /></>
          : <path d={P`M${C - 5.4} ${ys - 3.5}Q${C} ${ys + (top.shape === 'tank' ? 9 : 4)} ${C + 5.4} ${ys - 3.5}Z`} fill={SKIN} stroke="#000" strokeOpacity=".22" strokeWidth=".8" />}</>}
      {extra('belt') && <rect x={r1(C - wa - 1)} y={r1(Math.max(waistY, topEnd - 1))} width={r1(wa * 2 + 2)} height="2.6" fill={extra('belt')} />}
      {outer && <><clipPath id={`${id}o`}><path d={P`M-6 0H${C - 5.5}L${C - 6.5} ${H}H-6ZM126 0H${C + 5.5}L${C + 6.5} ${H}H126Z`} /></clipPath>
        <g clipPath={`url(#${id}o)`}><path d={outPath} fill={outer.color} />{shade(outPath, 'x')}<path d={P`M${C - 5.8} ${ys - 3}L${C - 6.5} ${outEnd}M${C + 5.8} ${ys - 3}L${C + 6.5} ${outEnd}`} stroke="#000" strokeOpacity=".3" strokeWidth="1" />
          {[-1, 1].map((s) => <rect key={s} x={r1(C + s * (ch + oe) * 0.62 - 3.5)} y={r1(yw + 3)} width="7" height="6.5" fill="none" stroke="#000" strokeOpacity=".22" strokeWidth=".6" />)}</g>
        {sleeves(1.93, arm * 2 + 2.6 + oe * 0.9, outer.color)}</>}
      {extra('scarf') && <><path d={P`M${C - 7} ${ys - 5}Q${C} ${ys + 3} ${C + 7} ${ys - 5}V${ys}Q${C} ${ys + 7} ${C - 7} ${ys}Z`} fill={extra('scarf')} /><rect x={C + 1} y={r1(ys + 1)} width="5" height={r1(H * 0.15)} fill={extra('scarf')} /></>}
      {extra('beanie') && <><path d={P`M${C - headW * 1.12} ${headH * 0.36}C${C - headW * 1.2} ${-headH * 0.34} ${C + headW * 1.2} ${-headH * 0.34} ${C + headW * 1.12} ${headH * 0.36}Z`} fill={extra('beanie')} /><path d={P`M${C - headW * 1.12} ${headH * 0.31}H${C + headW * 1.12}`} stroke="#000" strokeOpacity=".2" strokeWidth={r1(headH * 0.13)} /></>}
      {extra('cap') && <><path d={P`M${C - headW * 1.08} ${headH * 0.32}C${C - headW * 1.15} ${-headH * 0.26} ${C + headW * 1.15} ${-headH * 0.26} ${C + headW * 1.08} ${headH * 0.32}Z`} fill={extra('cap')} /><path d={P`M${C - headW * 1.08} ${headH * 0.3}Q${C} ${headH * 0.14} ${C + headW * 1.08} ${headH * 0.3}Q${C} ${headH * 0.52} ${C - headW * 1.08} ${headH * 0.3}Z`} fill={extra('cap')} stroke="#000" strokeOpacity=".3" strokeWidth=".6" /></>}
      {extra('tote') && <><path d={P`M${C - sh + 1} ${ys}Q${C - handX - 2} ${yc} ${C - handX - 1} ${yh - 2}`} fill="none" stroke={extra('tote')} strokeWidth="1.6" /><rect x={r1(C - handX - 9)} y={r1(yh - 3)} width="17" height="19" rx="1.5" fill={extra('tote')} stroke="#000" strokeOpacity=".2" strokeWidth=".6" /></>}
      {put.map(({ p, at }) => <image key={p.id} href={p.data} x={r1(at.x)} y={r1(at.y)} width={r1(at.w)} height={r1(at.h)} preserveAspectRatio="none"><title>{p.name}</title></image>)}
    </svg>
  );
}
