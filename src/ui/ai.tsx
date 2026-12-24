import { useEffect, useState } from 'react';
import { ExternalLink, Images, Shirt, Sparkles, Star } from 'lucide-react';
import { AI_HELP, aiKey, AiError, identify, looksLikeKey, trace, type AiFind, type Outline } from '../lib/ai';
import { photoLinks, searchFree, type FreePhoto } from '../lib/freephotos';
import { norm, type Index } from '../lib/match';
import { pesoRange, resale } from '../lib/format';
import { topEdition } from '../lib/rank';
import { CATEGORY_LABEL } from '../lib/types';
import { closeAll, closeSheet, goTab, notify, openSheet } from './nav';
import { Card, Switch } from './bits';
import { setTry } from './day';
import { openPhoto } from './photos';

/** Free photos with credit, loaded live, and links to the same piece on other sites. */
export function OnlinePhotos({ brand, piece, auto, sales = true }: { brand: string; piece: string; auto?: boolean; sales?: boolean }) {
  const [list, setList] = useState<FreePhoto[] | null>(null), [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle');
  const find = async () => { setState('busy'); try { setList(await searchFree(brand, piece)); setState('idle'); } catch { setState('failed'); } };
  useEffect(() => { if (auto && brand) void find(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Card icon={<Images size={17} />} title="Photos online">
      {list && list.length > 0 && <ul className="freep">{list.map((p) => <li key={p.id}><a href={p.page} target="_blank" rel="noopener noreferrer"><img src={p.src} alt={p.title} loading="lazy" onError={() => setList((l) => l && l.filter((x) => x.id !== p.id))} /><small>{p.by}, {p.license}</small></a></li>)}</ul>}
      {list?.length === 0 && <p className="muted">No free photo of this brand's clothes yet. The links below show more.</p>}
      {state === 'busy' && <p className="muted" role="status">Loading photos</p>}
      {state === 'failed' && <p className="muted">Photos could not load. The photo site may be busy, or you are offline. Try again in a minute.</p>}
      {brand && (!list || state === 'failed') && state !== 'busy' && <button type="button" className="btn soft" onClick={() => void find()}><Images size={17} />Show photos</button>}
      <div className="linkgrid">{photoLinks(brand, piece, sales).map(([t, u]) => <a key={t} className="btn soft" href={u} target="_blank" rel="noopener noreferrer"><ExternalLink size={15} />{t}</a>)}</div>
      {list && list.length > 0 && <p className="muted fine">Free-licensed photos from Openverse and Wikimedia Commons, matched by name. They may show a different model.</p>}
    </Card>
  );
}

function KeyForm({ onReady }: { onReady?: () => void }) {
  const [v, setV] = useState(''), [keep, setKeep] = useState(true), [bad, setBad] = useState(false), has = !!aiKey.get();
  const save = () => { const k = v.trim(); if (!looksLikeKey(k)) return setBad(true); aiKey.set(k, keep); setV(''); closeSheet(() => { notify('Key saved on this device'); onReady?.(); }); };
  return (
    <form className="stack" onSubmit={(e) => { e.preventDefault(); save(); }}>
      <p>AI search uses your own free Gemini key from Google. The app has no key of its own.</p>
      <ol className="steps"><li><a className="src" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">Open Google AI Studio</a> and sign in.</li><li>Create an API key and copy it.</li><li>Paste it here.</li></ol>
      <label className="field"><span className="lab">Your Gemini API key</span><input type="password" value={v} onChange={(e) => { setV(e.target.value); setBad(false); }} autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} maxLength={250} aria-invalid={bad} placeholder={has ? 'A key is saved. Paste to replace it.' : 'Paste your key'} />{bad && <small className="err">That does not look like a key. Copy it again without spaces.</small>}</label>
      <Switch label="Remember on this device" hint="Turn this off on a shared phone. The key is then forgotten when the app closes." on={keep} onChange={setKeep} />
      <div className="note small"><p><b>Before you use it</b></p><p>Your key is sent only to Google. It is never put in backups or links. Do not share it.</p><p>Each photo you search goes to Google. On the free plan, Google may use it to improve its products and people may review it, so keep faces and private things out of the photo.</p><p>Google requires users to be 18 or older, and does not offer the free plan to app users in the EEA, Switzerland or the UK.</p></div>
      <button className="btn main">Save key</button>
      {has && <button type="button" className="btn quiet bad" onClick={() => { aiKey.clear(); closeSheet(() => notify('Key removed from this device')); }}>Remove saved key</button>}
    </form>
  );
}
export const openKey = (onReady?: () => void) => openSheet('AI search key', <KeyForm {...(onReady ? { onReady } : {})} />);

function Result({ f, photo, shot, index, open, add }: { f: AiFind; photo: string; shot: HTMLCanvasElement; index: Index; open: Openers['open']; add: Openers['add'] }) {
  const n = norm(f.brand), brand = f.brand ? index.entries.find((e) => e.key === n)?.brand : undefined, rated = brand && !brand.listed, e = brand && topEdition(brand);
  const rows = ([['Type', CATEGORY_LABEL[f.cat]], ['Likely years', f.era], ['Made in', f.madeIn], ['Material', f.material], ['Colour', f.color], ['Size on tag', f.size]] as const).filter(([, v]) => v);
  const wear = () => closeAll(() => { setTry({ title: f.brand || f.item, pieces: [{ id: '', brand: f.brand || 'Unknown brand', edition: f.item, cat: f.cat, tier: 'COMMON', size: f.size }] }); goTab('fit'); });
  return (
    <div className="stack ref">
      <section className="card gold hero"><img className="shotmini" src={photo} alt="Your photo" /><div className="grow"><h3 className="caps">{f.brand || 'Brand not readable'}</h3><p>{f.item}</p><p className="muted">AI guess, {f.sure.toLowerCase()} confidence. Check the tag yourself before you pay.</p></div></section>
      <div className="grid2"><div className="stack">
        <Card icon={<Sparkles size={17} />} title="Details"><dl className="airows">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          {f.clues.length > 0 && <><p className="lab">What the AI saw</p><ul className="dots">{f.clues.map((c, i) => <li key={i}>{c}</li>)}</ul></>}
          {f.checks.length > 0 && <><p className="lab">Check before you buy</p><ul className="dots">{f.checks.map((c, i) => <li key={i}>{c}</li>)}</ul></>}</Card>
        <Card icon={<Star size={17} />} title="Rarity and price">
          {rated && e ? <p>In our list, {brand.name} ranges up to <b>{e.name}</b>, resale <b className="gold-t num">{resale(e)}</b>. Open the brand page and pick the edition that matches your tag.</p> : <p>{brand ? 'We know this brand but have not rated it yet.' : f.brand ? 'This brand is not in our list yet.' : 'Rarity needs a brand. Try a photo of the tag.'}</p>}
          {f.high > 0 && <p>AI price guess: <b className="gold-t num">{pesoRange(f.low, f.high)}</b>. It is not from real sales, so check the links.</p>}
          <div className="airow2">{brand ? <button className="btn main" onClick={() => open(brand, f)}>Open {brand.name}</button> : f.brand && <button className="btn main" onClick={() => add(f.brand)}>Add {f.brand} to my brands</button>}
          <button className="btn soft" onClick={wear}><Shirt size={17} />Try on in Fitting Room</button><button className="btn soft" onClick={() => openPhoto({ photo: shot, name: `${f.brand} ${f.item}`.trim(), cat: f.cat, onDone: () => closeAll(() => { setTry(null); goTab('fit'); }) })}><Images size={17} />Fit my real photo</button></div></Card>
      </div><OnlinePhotos brand={f.brand} piece={f.item} auto /></div>
    </div>
  );
}
interface Openers { open: (b: Index['entries'][number]['brand'], f: AiFind) => void; add: (name: string) => void }

/** Redrawing the photo smaller also drops its location and other hidden data. */
const shrink = (shot: HTMLCanvasElement) => {
  const k = Math.min(1, 1024 / Math.max(shot.width, shot.height)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(shot.width * k)); c.height = Math.max(1, Math.round(shot.height * k)); c.getContext('2d')?.drawImage(shot, 0, 0, c.width, c.height);
  return { c, photo: c.toDataURL('image/jpeg', 0.85) };
};
const explain = (e: unknown) => { const p = e instanceof AiError ? e.problem : 'busy', code = e instanceof AiError && e.code ? ` (code ${e.code})` : ''; notify(AI_HELP[p] + code, p === 'key' ? { label: 'Fix key', run: () => openKey() } : undefined, 7000); };
/** Asks for the edge of the piece, so it can be cut out of a busy photo. The cutting itself happens on the phone. */
export async function askOutline(shot: HTMLCanvasElement, done: (o: Outline) => void): Promise<void> {
  const key = aiKey.get();
  if (!key) return openKey(() => void askOutline(shot, done));
  if (!navigator.onLine) return notify(AI_HELP.offline);
  const { photo } = shrink(shot);
  try { done(await trace(photo.slice(photo.indexOf(',') + 1), key)); }
  catch (e) { if (e instanceof AiError && e.problem === 'unclear') notify('The AI could not find the edge of this piece. Try a photo with one whole piece in it.', undefined, 7000); else explain(e); }
}

/** Sends one shrunken photo to Google with the user's key, then shows what came back. */
export async function askAI(shot: HTMLCanvasElement, index: Index, o: Openers, stop: AbortSignal, here: () => boolean): Promise<void> {
  if (!navigator.onLine) return notify(AI_HELP.offline);
  const { c, photo } = shrink(shot);
  try {
    const f = await identify(photo.slice(photo.indexOf(',') + 1), aiKey.get(), stop);
    const show = () => openSheet('AI Search Result', <Result f={f} photo={photo} shot={c} index={index} {...o} />, true);
    // Never cover another screen the user moved to while waiting.
    if (here()) show(); else notify('Your AI answer is ready', { label: 'Show', run: show }, 20_000);
  } catch (e) { explain(e); }
}
/** Counts the wait, so a slow answer does not look frozen. */
export function Waiting() {
  const [s, setS] = useState(0);
  useEffect(() => { const t = setInterval(() => setS((n) => n + 1), 1000); return () => clearInterval(t); }, []);
  return <div className="ai-wait"><b role="status">Photo taken. You can lower your phone.</b><span><Sparkles size={16} />Asking the AI <i className="num">{s} s</i></span></div>;
}
