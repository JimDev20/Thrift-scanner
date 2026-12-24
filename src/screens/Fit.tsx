import { setTry, useTry } from '../ui/day';
import { useState } from 'react';
import { BellRing, BookOpen, Camera, Check, CircleCheck, CloudRain, ExternalLink, Leaf, Pencil, Snowflake, Star, Sun } from 'lucide-react';
import { useData, useSettings } from '../lib/hooks';
import { DEFAULT_BODY, saveSettings } from '../lib/db';
import { bottomFit, drawPiece, feetInches, inches, lengthNote, LIMITS, LOOK_SLOTS, looksFor, pounds, SEASONS, SEASON_NOTE, seasonNow, shoeFit, shoeSizes, topFit, WANTED, type BodyKey, type BottomShape, type Extra, type TopShape, type FitResult, type Season } from '../lib/fit';
import { byRarity } from '../lib/rank';
import { num } from '../lib/format';
import { TIER_LABEL, type Body, type Buy, type FitPref, type Photo, type Settings } from '../lib/types';
import { closeSheet, goTab, openSheet } from '../ui/nav';
import { Avatar, type Worn } from '../ui/Avatar';
import { Card, Chips, Field, Page, Segments, Stepper, Switch, TierTag } from '../ui/bits';
import { MEASURE, openPhoto, PhotoButton, usePhotos } from '../ui/photos';
import { hemNote, place } from '../lib/cutout';

const PREFS: { value: FitPref; label: string }[] = [{ value: 'regular', label: 'Regular / Relaxed' }, { value: 'slim', label: 'Slim' }, { value: 'oversized', label: 'Oversized' }];
const other = (k: BodyKey, n: number) => (k === 'height' ? feetInches(n) : k === 'weight' ? pounds(n) : k === 'foot' ? `US ${shoeSizes(n).usMen} men, EU ${shoeSizes(n).eu}` : inches(n));

const short = (s: string) => s.replace(' ft ', "'").replace(' in', '"');
const KindPick = ({ body, word }: { body: Body; word: 'Avatar' | 'Mannequin' }) => (
  <Segments label="Avatar" value={body.kind} options={(['boy', 'girl'] as const).map((k) => ({ value: k, label: <>{word === 'Mannequin' && k === body.kind && <CircleCheck size={15} />}{k === 'boy' ? 'Boy' : 'Girl'} {word}</> }))} onPick={(kind) => {
    if (kind === body.kind) return;
    // Swap to that figure's defaults only while the measurements are still untouched.
    const untouched = JSON.stringify(body) === JSON.stringify(DEFAULT_BODY[body.kind]);
    void saveSettings({ body: untouched ? DEFAULT_BODY[kind] : { ...body, kind } });
  }} />
);

/** Measurements and fit choices, used at first start and from the fitting room. */
export function BodyProfile({ settings }: { settings: Settings }) {
  const { body } = settings;
  const step = (k: BodyKey, slide = false) => {
    const { min, max, step: s, label, unit, how } = LIMITS[k];
    return <Stepper key={k} {...{ min, max, step: s, label, unit, how, slide }} alt={other(k, body[k])} value={body[k]} onChange={(n) => void saveSettings({ body: { ...body, [k]: n } })} />;
  };
  return (
    <div className="stack">
      <KindPick body={body} word="Mannequin" />
      <div className="bp-top"><div className="stack tight">{step('height', true)}{step('weight', true)}</div><div className="stage mini"><Avatar body={body} measure /></div></div>
      <div className="bp-grid">{(['chest', 'shoulder', 'waist', 'hips', 'inseam', 'foot'] as BodyKey[]).map((k) => step(k))}</div>
      <section className="card stack tight">
        <div className="row"><BellRing size={20} className="gold-t" /><div className="grow"><Switch label="Enable automatic outfit matching alert" hint="Tells you when a buy completes an outfit." on={settings.outfitAlert} onChange={(outfitAlert) => void saveSettings({ outfitAlert })} /></div></div>
        <p className="lab">Default garment fit preference</p>
        <Segments label="Preferred fit" value={settings.fitPref} options={PREFS} onPick={(fitPref) => void saveSettings({ fitPref })} />
      </section>
    </div>
  );
}
function BodySheet() {
  const s = useSettings();
  return s ? <div className="stack"><p className="muted">Used offline for the fitting room, shoe sizes and seasonal outfit ideas. Saved as you change it.</p><BodyProfile settings={s} /><p className="muted fine mid">All measurements are saved 100% locally on this device. They never leave your phone.</p><div className="sticky-act"><button className="btn main big" onClick={() => closeSheet()}>Done</button></div></div> : null;
}
const editBody = () => openSheet('Body Profile & Avatar Setup', <BodySheet />, true);

const SEASON_ICON: Record<Season, typeof Sun> = { 'Hot and dry': Sun, Rainy: CloudRain, 'Cool amihan': Leaf, 'Cold trip': Snowflake };
type Mode = 'mine' | 'looks' | 'check' | 'try';
type Kind = 'top' | 'outer' | 'bottom' | 'shoes';
export function Fit() {
  const settings = useSettings(), data = useData();
  const trying = useTry();
  const [chosen, choose] = useState<Mode | null>(null);
  const setMode = (v: Mode) => { setTry(null); choose(v); };
  const [season, setSeason] = useState<Season>(seasonNow());
  const [lookId, setLook] = useState('');
  const [kind, setKind] = useState<Kind>('top');
  const [m, setM] = useState<Record<Kind | 'inseam', string>>({ top: '', outer: '', bottom: '', shoes: '', inseam: '' });
  const photos = usePhotos();
  const [on, setOn] = useState<string[] | null>(null);
  if (!settings || !photos) return <Page title="Fitting Room & Sizing">{null}</Page>;
  const mine = photos, mode: Mode = trying ? 'try' : chosen ?? (mine.length ? 'mine' : 'looks'); // real pieces first, ideas until there are some
  const { body, fitPref } = settings, looks = looksFor(body.kind, season), look = looks.find((l) => l.id === lookId) ?? looks[0]!;
  const val = num(m[kind]);
  const range: Record<Kind, [number, number]> = { top: [25, 100], outer: [25, 100], bottom: [20, 90], shoes: [15, 36] };
  const okVal = val !== null && val >= range[kind][0] && val <= range[kind][1] ? val : null;
  const err = m[kind].trim() && okVal === null ? `Enter centimetres between ${range[kind][0]} and ${range[kind][1]}.` : undefined;
  const res: FitResult | null = okVal === null ? null : kind === 'bottom' ? bottomFit(body, okVal) : kind === 'shoes' ? shoeFit(body, okVal) : topFit(body, okVal, kind === 'outer');
  const ease = res ? Math.max(0, Math.min(60, res.ease)) : undefined, e = ease === undefined ? {} : { ease }, hot = '#d99a1c';
  // Newest piece of each type goes on first; after that the user's own choice stands.
  const wearing = on ? mine.filter((p) => on.includes(p.id)) : mine.filter((p, i) => mine.findIndex((q) => q.cat === p.cat) === i && !(p.cat === 'dress' && mine.some((q) => q.cat === 'top' || q.cat === 'bottom')));
  const toggle = (p: Photo) => { const ids = wearing.map((x) => x.id); setOn(ids.includes(p.id) ? ids.filter((x) => x !== p.id) : [...wearing.filter((x) => x.cat !== p.cat && !(p.cat === 'dress' && (x.cat === 'top' || x.cat === 'bottom')) && !(x.cat === 'dress' && (p.cat === 'top' || p.cat === 'bottom'))).map((x) => x.id), p.id]); };
  const verdict = (p: Photo): FitResult | null => (p.cat === 'accessory' ? null : p.cat === 'bottom' ? bottomFit(body, p.across) : p.cat === 'footwear' ? shoeFit(body, p.across) : topFit(body, p.across, p.cat === 'outer'));
  const shoe = shoeSizes(body.foot), photoOf = (id: string) => (id ? mine.find((p) => p.buyId === id) : undefined);
  const triedPhotos = (trying?.pieces ?? []).flatMap((p) => photoOf(p.id) ?? []), cats = (trying?.pieces ?? []).map((p) => p.cat), dress = cats.includes('dress');
  const tried: Worn = { ...(cats.includes('top') || dress ? {} : { top: { color: '#c9cbd0', shape: 'tee' } }), ...(cats.includes('bottom') || dress ? {} : { bottom: { color: '#5a6170', shape: 'jeans' } }), ...(cats.includes('footwear') ? {} : { shoes: { color: '#7d808a', shape: 'sneaker' } }) };
  const fillers = Object.keys(tried).length > 0;
  for (const p of trying?.pieces ?? []) {
    if (photoOf(p.id)) continue;
    const d = drawPiece(p.cat, `${p.brand} ${p.edition}`), c = { color: d.color, name: d.name };
    if (p.cat === 'dress') { tried.top = { ...c, shape: 'tee' }; tried.bottom = { ...c, shape: 'skirt' }; }
    else if (d.slot === 'extra') tried.extras = [...(tried.extras ?? []), { ...c, shape: d.shape as Extra }];
    else if (d.slot === 'outer') tried.outer = c;
    else if (d.slot === 'top') tried.top = { ...c, shape: d.shape as TopShape };
    else if (d.slot === 'bottom') tried.bottom = { ...c, shape: d.shape as BottomShape };
    else tried.shoes = { ...c, shape: d.shape };
  }
  const worn: Worn = mode === 'mine' ? {} : mode === 'try' ? tried : mode === 'looks'
    ? { top: look.top, bottom: look.bottom, shoes: look.shoes, extras: look.extras, ...(look.outer ? { outer: { ...look.outer, long: look.id === 'overcoat' } } : {}) }
    : { top: { color: '#c9cbd0', shape: 'tee', ...(kind === 'top' ? { ...e, color: hot } : {}) }, bottom: { color: '#5a6170', shape: 'jeans', ...(kind === 'bottom' ? { ...e, color: hot } : {}) }, shoes: { color: kind === 'shoes' ? hot : '#7d808a', shape: 'sneaker' }, ...(kind === 'outer' ? { outer: { color: hot, ...e } } : {}) };
  const own = (cat: string): Buy | undefined => [...(data?.buys ?? [])].filter((b) => b.category === cat).sort((a, b) => byRarity(a, b) || b.at - a.at)[0];
  const slots = [...LOOK_SLOTS.flatMap(({ key, cat, label }) => { const p = look[key]; return p ? [{ key: key as string, label, name: p.name, color: p.color, mine: own(cat) }] : []; }),
    ...look.extras.map((p, i) => ({ key: `x${i}`, label: 'Accessory', name: p.name, color: p.color, mine: i ? undefined : own('accessory') }))];
  const have = slots.filter((s) => s.mine).length;
  const tips = slots.filter((s) => s.key === (look.outer ? 'outer' : 'top') || s.key === 'bottom' || s.key === 'shoes');
  const inseam = num(m.inseam) ?? 0, SeasonIcon = SEASON_ICON[season];
  // A find with a photo is shown as that photo. The rest stay drawn.
  const lookPhotos = mode !== 'looks' ? [] : slots.flatMap((s) => { const p = s.mine && photoOf(s.mine.id); return p ? [p] : []; });
  for (const p of lookPhotos) { if (p.cat === 'footwear') delete worn.shoes; else if (p.cat === 'outer' || p.cat === 'bottom' || p.cat === 'top') delete worn[p.cat]; }
  const shownPhotos = mode === 'mine' ? wearing : mode === 'try' ? triedPhotos : lookPhotos;
  return (
    <Page title="Fitting Room & Sizing" actions={<KindPick body={body} word="Avatar" />}>
      <div className="room">
        <div className="stack">
          <div className="stage fitting">
            <div className="tips">{mode === 'mine' && wearing.filter((p) => p.cat !== 'accessory').map((p) => <div key={p.id} className={`tip k-${p.cat === 'footwear' ? 'shoes' : p.cat}`}><b>{p.name}</b><small>{verdict(p)?.name}</small></div>)}
              {mode === 'looks' && tips.map((s) => <div key={s.key} className={`tip k-${s.key}`}><b>{s.mine ? `${s.mine.brandName} (${TIER_LABEL[s.mine.tier]})` : s.name}</b><small>{s.mine ? (s.mine.size ? `Size ${s.mine.size}` : s.name) : 'Still to find'}</small></div>)}
              {mode === 'try' && trying!.pieces.filter((p) => p.cat !== 'accessory').map((p, i) => <div key={i} className={`tip k-${p.cat === 'footwear' ? 'shoes' : p.cat}`}><b>{p.brand} ({TIER_LABEL[p.tier]})</b><small>{(photoOf(p.id) && verdict(photoOf(p.id)!)?.name) || (p.size ? `Size ${p.size}` : p.edition)}</small></div>)}
              {mode === 'check' && res && <div className="tip"><b>{res.name}</b><small>{res.ease} cm of room</small></div>}</div>
            <Avatar body={body} worn={worn} photos={shownPhotos} />
            <section className="card specs" aria-label="Body measurements"><h2>Body Measurements</h2><dl>
              <div><dt>Height</dt><dd>{short(feetInches(body.height))}<small>({body.height} cm)</small></dd></div><div><dt>Weight</dt><dd>{pounds(body.weight)}<small>({body.weight} kg)</small></dd></div>
              <div className="ln"><dt>Chest</dt><dd>{short(inches(body.chest))}</dd></div><div className="ln"><dt>Shoulder</dt><dd>{short(inches(body.shoulder))}</dd></div><div><dt>Waist</dt><dd>{short(inches(body.waist))}</dd></div>
              <div><dt>Shoe</dt><dd>{body.kind === 'girl' ? shoe.usWomen : shoe.usMen}&nbsp;US<small>({shoe.eu} EU)</small></dd></div></dl>
              <button className="btn soft" onClick={editBody}>Edit Body Specs</button></section>
          </div>
        </div>
        <div className="stack">
          <Segments label="View" value={mode} options={[{ value: 'looks', label: 'Outfit Ideas' }, { value: 'mine', label: 'My Pieces' }, { value: 'check', label: 'Check a Fit' }]} onPick={setMode} />
          {mode === 'try' && <Card title={trying!.title} side={<button className="link" onClick={() => setMode('looks')}>Take off</button>}>
            <ul className="tryl">{trying!.pieces.map((p, i) => { const ph = photoOf(p.id), v = ph && verdict(ph); return <li key={i}><p><b>{p.brand}</b> {p.edition} <TierTag tier={p.tier} /></p><small>{ph ? `Your photo, to scale.${v ? ` ${v.name}. ${v.advice}` : ''}` : 'Drawn from its type and name.'}</small>{p.id && !ph && <PhotoButton buyId={p.id} name={p.brand} cat={p.cat} />}</li>; })}</ul>
            <p className="muted fine">{fillers ? 'Grey clothes only fill in the parts you did not pick. ' : ''}{triedPhotos.length < trying!.pieces.length ? 'Drawn pieces show the usual colour, not the exact item. Add a photo to see the real one at its real size.' : ''}</p></Card>}
          {mode === 'mine' && <Card title="Try on real pieces" side={mine.length > 0 ? <button className="link" onClick={() => openPhoto({ onDone: () => setOn(null) })}><Camera size={17} />Add</button> : undefined}>
            {!mine.length ? <div className="stack"><p>Photograph a piece laid flat and measure it. It appears on your avatar at its real size, so you see the width and length before you buy.</p><button className="btn main" onClick={() => openPhoto({ onDone: () => setOn(null) })}><Camera size={18} />Add your first piece</button></div>
              : <><ul className="rackl" aria-label="Your pieces">{mine.map((p) => <li key={p.id}><button aria-pressed={wearing.includes(p)} onClick={() => toggle(p)}><img src={p.data} alt="" /><b>{p.name}</b></button><button className="icon-btn" aria-label={`Edit ${p.name}`} onClick={() => openPhoto({ start: p })}><Pencil size={17} /></button></li>)}</ul>
                {wearing.map((p) => { const r = verdict(p), at = place(p, p.cat, body); return <div key={p.id} className={`fitres sm ${r?.name.startsWith('Too') ? 'no' : ''}`}><b>{r?.name ?? 'Accessory'}</b><p><strong>{p.name}.</strong> {r?.advice}</p>{MEASURE[p.cat].length && p.cat !== 'accessory' && <p className="muted">{hemNote(p.cat, at.y + at.h, body)}{!p.length && ' Length is judged from the photo.'}</p>}</div>; })}
                <p className="muted fine">Width and length are to scale from your measurements. Fabric drape is not simulated, so treat it as a close guide.</p></>}
          </Card>}
          {mode === 'looks' && <>
            <Card title="Seasonal head-to-toe outfit pairings">
              <h3 className="look-n"><SeasonIcon size={17} className="gold-t" />{look.name}</h3>
              <ul className="slots">{slots.map((s) => <li key={s.key} className={s.mine ? 'have' : ''}><span className="box" role="img" aria-label={s.mine ? 'You have one' : 'Still to find'}>{s.mine && <Check size={11} strokeWidth={4} />}</span><span className="grow">{s.label}: {s.mine ? `${s.mine.brandName} (${TIER_LABEL[s.mine.tier]})` : s.name}{s.mine && <small> for {s.name.toLowerCase()}</small>}</span><i style={{ background: s.color }} /><a href={`https://commons.wikimedia.org/w/index.php?ns6=1&search=${encodeURIComponent(s.name)}`} target="_blank" rel="noopener noreferrer" aria-label={`Free photos of ${s.name.toLowerCase()}`}><ExternalLink size={15} /></a></li>)}</ul>
              <p className="gold-t row starl"><Star size={14} fill="currentColor" />{have === slots.length ? 'Complete Outfit from your Daily Collection!' : `You have ${have} of ${slots.length} parts in your finds`}</p>
              <p className="muted">{look.why}</p></Card>
            <Chips label="Season" value={season} options={SEASONS.map((s) => ({ value: s, label: s }))} onPick={(s) => { setSeason(s); setLook(''); }} />
            <Card title={season}><p className="muted">{SEASON_NOTE[season]}</p>
              <div className="looks" role="group" aria-label="Outfits">{looks.map((l) => <button key={l.id} aria-pressed={l === look} onClick={() => setLook(l.id)}>
                <span className="sw">{[l.outer, l.top, l.bottom, l.shoes].map((p, i) => p && <i key={i} style={{ background: p.color }} />)}</span><b>{l.name}</b></button>)}</div></Card></>}
          {mode === 'check' && <Card title="Check a fit"><div className="stack">
            <Chips label="Piece" value={kind} options={[{ value: 'top', label: 'Top' }, { value: 'outer', label: 'Jacket' }, { value: 'bottom', label: 'Bottom' }, { value: 'shoes', label: 'Shoes' }]} onPick={setKind} />
            <Field key={kind} label={kind === 'bottom' ? 'Waistband laid flat (cm)' : kind === 'shoes' ? 'Insole length (cm)' : 'Armpit to armpit laid flat (cm)'} inputMode="decimal" value={m[kind]} onText={(v) => setM({ ...m, [kind]: v })} error={err} placeholder={kind === 'bottom' ? '42' : kind === 'shoes' ? '27' : '54'} hint="Measure the piece, not yourself." />
            {kind === 'bottom' && <Field label="Inseam (cm, optional)" inputMode="decimal" value={m.inseam} onText={(v) => setM({ ...m, inseam: v })} placeholder="76" />}
            {res && <div className={`fitres ${res.name.startsWith('Too') ? 'no' : ''}`} aria-live="polite"><b>{res.name}</b><p>{res.advice}</p>{kind === 'bottom' && inseam >= 10 && inseam <= 120 && <p>{lengthNote(body, inseam)}</p>}
              {kind !== 'shoes' && !res.name.startsWith('Too') && <p className="muted">{WANTED[fitPref].includes(res.name) ? `Matches your ${fitPref} fit.` : `Not your usual ${fitPref} fit.`}</p>}</div>}
            {kind === 'shoes' && <><p className="muted">Your size: US men {shoe.usMen}, US women {shoe.usWomen}, UK {shoe.uk}, EU {shoe.eu}, Japan {shoe.cm}.</p><p className="muted">Heritage work boots often run big. Try half a size down.</p></>}
          </div></Card>}
          <button className="btn soft pillb" onClick={() => goTab('manual')}><BookOpen size={15} />Quick Guide: How Tag Sizes vs. Actual Measurements Work</button>
        </div>
      </div>
    </Page>
  );
}
