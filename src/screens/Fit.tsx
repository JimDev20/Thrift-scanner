import { useState } from 'react';
import { useData, useSettings } from '../lib/hooks';
import { DEFAULT_BODY, saveSettings } from '../lib/db';
import { bottomFit, lengthNote, LIMITS, LOOK_SLOTS, looksFor, SEASONS, SEASON_NOTE, seasonNow, shoeFit, shoeSizes, topFit, type BodyKey, type FitResult, type Season } from '../lib/fit';
import { byRarity } from '../lib/rank';
import { num } from '../lib/format';
import type { Body } from '../lib/types';
import { Avatar, type Worn } from '../ui/Avatar';
import { Chips, Field, Page, Section, Segments, Stepper } from '../ui/bits';
import { Tools } from '../ui/Tools';

export function BodyEditor({ body, keys }: { body: Body; keys?: BodyKey[] }) {
  return <div className="steps">{(keys ?? (Object.keys(LIMITS) as BodyKey[])).map((k) => { const { min, max, step, label, unit, how } = LIMITS[k];
    return <Stepper key={k} {...{ min, max, step, label, unit, how }} value={body[k]} onChange={(n) => void saveSettings({ body: { ...body, [k]: n } })} />; })}</div>;
}
export const KindPick = ({ body }: { body: Body }) => (
  <Segments label="Avatar" value={body.kind} options={[{ value: 'boy', label: 'Boy' }, { value: 'girl', label: 'Girl' }]} onPick={(kind) => {
    if (kind === body.kind) return;
    // Swap to that figure's defaults only while the measurements are still untouched.
    const untouched = JSON.stringify(body) === JSON.stringify(DEFAULT_BODY[body.kind]);
    void saveSettings({ body: untouched ? DEFAULT_BODY[kind] : { ...body, kind } });
  }} />
);
type Mode = 'looks' | 'check' | 'body';
type Kind = 'top' | 'outer' | 'bottom' | 'shoes';

export function Fit() {
  const settings = useSettings(), data = useData();
  const [mode, setMode] = useState<Mode>('looks');
  const [season, setSeason] = useState<Season>(seasonNow());
  const [lookId, setLook] = useState('');
  const [kind, setKind] = useState<Kind>('top');
  const [m, setM] = useState<Record<Kind | 'inseam', string>>({ top: '', outer: '', bottom: '', shoes: '', inseam: '' });
  if (!settings) return <Page title="Fitting room">{null}</Page>;
  const body = settings.body, looks = looksFor(body.kind, season), look = looks.find((l) => l.id === lookId) ?? looks[0]!;
  const val = num(m[kind]);
  const range: Record<Kind, [number, number]> = { top: [25, 100], outer: [25, 100], bottom: [20, 90], shoes: [15, 36] };
  const okVal = val !== null && val >= range[kind][0] && val <= range[kind][1] ? val : null;
  const err = m[kind].trim() && okVal === null ? `Enter centimetres between ${range[kind][0]} and ${range[kind][1]}.` : undefined;
  const res: FitResult | null = okVal === null ? null : kind === 'bottom' ? bottomFit(body, okVal) : kind === 'shoes' ? shoeFit(body, okVal) : topFit(body, okVal, kind === 'outer');
  const ease = res ? Math.max(0, Math.min(60, res.ease)) : undefined, e = ease === undefined ? {} : { ease };
  const worn: Worn = mode === 'body' ? {} : mode === 'looks'
    ? { top: look.top, bottom: look.bottom, shoes: look.shoes, extras: look.extras, ...(look.outer ? { outer: { color: look.outer.color, long: look.id === 'overcoat' } } : {}) }
    : { top: { color: '#dfe2e8', shape: 'tee', ...(kind === 'top' ? { ...e, color: '#c4303b' } : {}) }, bottom: { color: '#5c81ab', shape: 'jeans', ...(kind === 'bottom' ? { ...e, color: '#c4303b' } : {}) }, shoes: { color: kind === 'shoes' ? '#c4303b' : '#33373f', shape: 'sneaker' }, ...(kind === 'outer' ? { outer: { color: '#c4303b', ...e } } : {}) };
  const shoe = shoeSizes(body.foot);
  const own = (cat: string) => [...(data?.buys ?? [])].filter((b) => b.category === cat).sort((a, b) => byRarity(a, b) || b.at - a.at)[0];
  return (
    <Page title="Fitting room" actions={<Tools />}>
      <Segments label="View" value={mode} options={[{ value: 'looks', label: 'Outfits' }, { value: 'check', label: 'Check a fit' }, { value: 'body', label: 'My body' }]} onPick={setMode} />
      <div className="room">
        <div className="stage"><Avatar body={body} worn={worn} /></div>
        <div>
          {mode === 'looks' && <>
            <Chips label="Season" value={season} options={SEASONS.map((s) => ({ value: s, label: s }))} onPick={(s) => { setSeason(s); setLook(''); }} />
            <p className="muted">{SEASON_NOTE[season]}</p>
            <div className="looks" role="group" aria-label="Outfits">{looks.map((l) => <button key={l.id} aria-pressed={l === look} onClick={() => setLook(l.id)}>
              <span className="sw">{[l.outer, l.top, l.bottom, l.shoes].map((p, i) => p && <i key={i} style={{ background: p.color }} />)}</span><b>{l.name}</b></button>)}</div>
            <Section title={look.name}><p>{look.why}</p>
              <ul className="list plain">{LOOK_SLOTS.map(({ key, cat, label }) => { const p = look[key], mine = own(cat); return p && <li key={key} className="slot"><i style={{ background: p.color }} /><span className="grow"><b>{p.name}</b><small>{mine ? `From your haul: ${mine.brandName}` : label}</small></span></li>; })}
                {look.extras.map((p) => <li key={p.name} className="slot"><i style={{ background: p.color }} /><span className="grow"><b>{p.name}</b><small>{own('accessory') ? `From your haul: ${own('accessory')!.brandName}` : 'Accessory'}</small></span></li>)}</ul></Section></>}
          {mode === 'check' && <div className="stack">
            <Chips label="Piece" value={kind} options={[{ value: 'top', label: 'Top' }, { value: 'outer', label: 'Jacket' }, { value: 'bottom', label: 'Bottom' }, { value: 'shoes', label: 'Shoes' }]} onPick={setKind} />
            <Field key={kind} label={kind === 'bottom' ? 'Waistband laid flat (cm)' : kind === 'shoes' ? 'Insole length (cm)' : 'Armpit to armpit laid flat (cm)'} inputMode="decimal" value={m[kind]} onText={(v) => setM({ ...m, [kind]: v })} error={err} placeholder={kind === 'bottom' ? '42' : kind === 'shoes' ? '27' : '54'} hint="Measure the piece, not yourself." />
            {kind === 'bottom' && <Field label="Inseam (cm, optional)" inputMode="decimal" value={m.inseam} onText={(v) => setM({ ...m, inseam: v })} placeholder="76" />}
            {res && <div className={`fitres ${res.name.startsWith('Too') ? 'no' : ''}`} aria-live="polite"><b>{res.name}</b><p>{res.advice}</p>{kind === 'bottom' && (num(m.inseam) ?? 0) >= 10 && (num(m.inseam) ?? 0) <= 120 && <p>{lengthNote(body, num(m.inseam)!)}</p>}</div>}
            {kind === 'shoes' && <p className="muted">Heritage work boots often run big. Try half a size down.</p>}
          </div>}
          {mode === 'body' && <><KindPick body={body} /><BodyEditor body={body} /></>}
          {(mode === 'body' || (mode === 'check' && kind === 'shoes')) && <Section title="Your shoe size"><dl className="stats shoe"><div><dt>US men</dt><dd>{shoe.usMen}</dd></div><div><dt>US women</dt><dd>{shoe.usWomen}</dd></div><div><dt>UK</dt><dd>{shoe.uk}</dd></div><div><dt>EU</dt><dd>{shoe.eu}</dd></div><div><dt>Japan</dt><dd>{shoe.cm}</dd></div></dl></Section>}
        </div>
      </div>
    </Page>
  );
}
