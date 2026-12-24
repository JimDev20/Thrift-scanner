import { useState } from 'react';
import { BookOpen, Search } from 'lucide-react';
import { ART } from '../ui/Art';
import { Card, Empty, Page, TierTag } from '../ui/bits';
import { goTab } from '../ui/nav';
import { Tools } from '../ui/Tools';

const TOPICS: { art: keyof typeof ART; title: string; text: string }[] = [
  { art: 'scan', title: 'Scanning Tags Offline', text: 'Point at the neck tag, care label or shoe tongue inside the box. Use zoom and the light for dim stalls. Tap Manual Search for cursive or faded logos. Works 100% offline.' },
  { art: 'buy', title: '"Sure Buy" & Store Matching', text: 'Tapping Sure Buy saves the piece to your Daily Collection. The app uses GPS to tag the shop. If GPS drifts indoors, pick the stall or save it as a pending pin.' },
  { art: 'rare', title: 'Treasure-Hunt Rarity & Outfits', text: 'Mythic and rare editions stay pinned at the top. A top and a bottom bought on the same day bundle into an outfit by themselves. Shoes complete it.' },
  { art: 'map', title: 'Offline Map & Store Highlights', text: 'Pin stores with a Google Maps link and the location is saved offline. Stores with the most rare outfits get gold and emerald glowing halos.' },
  { art: 'days', title: 'Good-Find Day Analytics', text: 'The app works out which weekday gives you the most rare finds at each stall, from your own buys. Look for the "Proven Pattern" badge.' },
  { art: 'wait', title: 'Pending Pin Reconciliation', text: 'Buys without a shop are saved as pending. Later, paste the Google Maps link or pick a saved shop to anchor them to accurate analytics.' },
];
const MORE: [string, string][] = [
  ['How rarity works', 'Brands are ordered by their rarest edition, then by the highest resale price. Most pieces you find are the common edition, so check the clue before you pay for a mythic one.'],
  ['Where prices come from', 'They are our own estimates for used pieces in good condition, not live prices. Real prices change daily, so each brand has buttons for sold items on eBay, listings on Carousell and photos to compare. Those need a connection.'],
  ['The wider brand list', 'Beyond the brands with prices, the app knows thousands of clothing and shoe brands by name, country and founding year from Wikidata. They say Not rated because we have no trustworthy price. No list has every brand, so you can add your own.'],
  ['Trying on a real piece', 'In Fitting Room, open My pieces and add a photo of the piece laid flat on a plain surface. Measure armpit to armpit and collar to hem, or waistband and full length for trousers. The photo is cut out and sized to your body on this phone.'],
  ['What counts as an outfit', 'A top and a bottom bought on the same day, a dress, or any set you build yourself. No piece is counted twice. Shoes, jackets and accessories complete an outfit.'],
  ['How the shop is chosen', 'The app uses your location only when you tap Sure Buy, and only if a shop has a pin. It asks you when the signal is worse than 60 m or two shops are within 15 m of each other.'],
  ['Getting a Google Maps pin', 'While online, find the shop in Google Maps in your browser. Copy the long link, or hold on the spot and copy the two numbers. Paste either one into the shop. Short maps.app.goo.gl links do not work because they hide the location.'],
  ['AI search', 'Point the camera at the tag or piece and tap AI Search once. It takes one photo, so you can lower your phone while you wait. It works only online. You need your own free Gemini key, saved only on your device. The photo is sent to Google. The answer is a guess, so check the tag before you pay.'], ['Real photos with a busy background', 'When you add a photo of a piece, tap Cut out with AI to remove a rack, hanger or patterned floor. It needs internet and your own free Gemini key. Your measurements still set the size on the avatar. Shoot from the front, because a tilted or folded piece will look tilted or folded.'], ['Streets on the map', 'The map shows your shops at true distances, so it works with no signal. Tap the map button to add streets from OpenStreetMap. That needs a connection, and OpenStreetMap can then see which area you are viewing. It is off until you turn it on. A bigger halo means more rare outfits from that shop. Tap a pin, then Google Maps for directions.'],
  ['Best day to hunt', 'Each weekday gets a score from rare finds per visit and the share of buys that were rare. Under 3 visits is an early signal. From 3 visits it is a proven pattern.'],
  ['Tag size and real size', 'Tag sizes changed over the years and between countries, so an old L can fit like an M. Lay the piece flat and measure armpit to armpit or across the waistband. In Fitting Room, Check a fit compares that with your body.'],
  ['Backups', 'Everything is stored only on this phone. Export a backup in Settings now and then, above all before you clear browser data or change phones.'],
  ['The tag will not read', 'Flatten the tag, fill the box with the brand name and hold still. Script logos often fail: use Manual search.'],
  ['It found the wrong brand', 'Open Legit check on the result for other matches, or search by name.'],
  ['The wrong shop was saved', 'Tap Change on the message, or open the piece in Daily Collection and change it there. Set your shop on the Scan screen in crowded buildings.'],
  ['The camera is blocked', 'Allow the camera for this app in your phone settings. You can always use a photo.'],
];

export function Manual() {
  const [q, setQ] = useState('');
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const hit = (...t: string[]) => { const s = t.join(' ').toLowerCase(); return words.every((w) => s.includes(w)); };
  const topics = TOPICS.map((t, i) => ({ ...t, n: i + 1 })).filter((t) => hit(t.title, t.text)), more = MORE.filter((m) => hit(...m));
  return (
    <Page title={<><BookOpen size={19} className="gold-t" aria-hidden="true" /> Thrifter's Manual & Guide</>} sub="Learn how the offline features & analytics work" actions={<Tools />}>
      <div className="search"><Search size={17} /><input type="search" aria-label="Search the manual" placeholder="Search guide topics (e.g. GPS drift, outfits)..." value={q} maxLength={60} onChange={(e) => setQ(e.target.value)} /></div>
      {!topics.length && !more.length && <Empty icon={<BookOpen size={36} />} title="No topic matches" text="Try one word, such as shop, tag or backup." />}
      {topics.length > 0 && <ol className="topics">{topics.map(({ art, title, text, n }) => <li key={title} className="card topic">{ART[art]}<div><h2>{n}. {title}</h2><p>{text}</p></div></li>)}</ol>}
      <div className="grid2">
        {more.length > 0 && <Card id="full" title="Full offline guide"><div className="faq">{more.map(([a, b]) => <details key={a}><summary>{a}</summary><p>{b}</p></details>)}</div></Card>}
        {!words.length && <Card title="Rarity levels"><dl className="tiers">{([['MYTHIC', 'Grails. Stop and check every detail.'], ['RARE', 'Strong resale. Usually worth it.'], ['UNCOMMON', 'Good if the price is low.'], ['COMMON', 'Buy it to wear it.']] as const).map(([t, d]) => <div key={t}><dt><TierTag tier={t} /></dt><dd>{d}</dd></div>)}</dl></Card>}
      </div>
      <p className="card help"><b>Need Help?</b><button className="link" onClick={() => { setQ(''); requestAnimationFrame(() => document.getElementById('full')?.scrollIntoView({ block: 'start' })); }}>Read Full Offline Doc</button><button className="link" onClick={() => goTab('settings')}>Export/Import Data</button></p>
    </Page>
  );
}
