import { Page, Section, TierTag } from '../ui/bits';
import { goTab } from '../ui/nav';

const STEPS: [string, string][] = [
  ['Scan the tag', 'Fit the brand name inside the box and tap Scan tag. Use the light in dim stalls.'],
  ['Check the edition', 'Pick the edition that matches the tag. The rarity and price range follow your choice.'],
  ['Tap Sure Buy', 'Add the price you paid if you want to track spending. The piece is saved right away.'],
  ['Confirm the shop', 'If you are near one saved shop, it attaches by itself. If not, you pick, add one, or leave it pending.'],
];
const MORE: [string, string][] = [
  ['How rarity works', 'Brands are ordered by their rarest edition, then by the highest resale price. Most pieces you find are the common edition, so check the clue before you pay for a mythic one.'],
  ['Where prices come from', 'They are hand-written estimates for used pieces in good condition. They do not update online. Edit any saved piece, or add your own brand with your own prices.'],
  ['What counts as an outfit', 'A top and a bottom bought on the same day, a dress, or any set you build yourself. No piece is counted twice. Shoes, jackets and accessories complete an outfit.'],
  ['How the shop is chosen', 'The app uses your location only when you tap Sure Buy, and only if a shop has a pin. It asks you when the signal is worse than 60 m or two shops are within 15 m of each other.'],
  ['Getting a Google Maps pin', 'While online, find the shop in Google Maps in your browser. Copy the long link, or hold on the spot and copy the two numbers. Paste either one into the shop. Short maps.app.goo.gl links do not work because they hide the location.'],
  ['Pending pins', 'Pieces saved without a shop still count in your totals. Open Haul or Shops later and tap Attach shop.'],
  ['The map has no streets', 'It shows your shops at true distances so it works with no signal. A bigger halo means more rare outfits from that shop. Tap a pin, then Open in Google Maps for directions.'],
  ['Best day to hunt', 'Each weekday gets a score from rare finds per visit and the share of buys that were rare. Under 3 visits is an early signal. From 3 visits it is a proven pattern.'],
  ['Fitting room', 'Lay the piece flat and measure it. The app compares it with your body and says slim, tailored, boxy or oversized.'],
  ['Backups', 'Everything is stored only on this phone. Export a backup in Settings now and then, above all before you clear browser data or change phones.'],
];
const FIX: [string, string][] = [
  ['The tag will not read', 'Flatten the tag, fill the box with the brand name and hold still. Script logos often fail: use Search.'],
  ['It found the wrong brand', 'Scroll down in the result for other matches, or search by name.'],
  ['The wrong shop was saved', 'Tap Change on the message, or open the piece in Haul and change it there. Set your shop at the top of the Scan screen in crowded buildings.'],
  ['The camera is blocked', 'Allow the camera for this app in your phone settings. You can always use a photo.'],
];
const Faq = ({ items }: { items: [string, string][] }) => <div className="faq">{items.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>;

export const Guide = () => (
  <Page title="Guide" sub="How it works">
    <div className="grid2">
      <div>
        <Section title="Your first minute"><ol className="how">{STEPS.map(([t, d]) => <li key={t}><b>{t}</b><p>{d}</p></li>)}</ol><button className="btn main" onClick={() => goTab('scan')}>Scan a tag</button></Section>
        <Section title="Rarity"><dl className="tiers">{([['MYTHIC', 'Grails. Stop and check every detail.'], ['RARE', 'Strong resale. Usually worth it.'], ['UNCOMMON', 'Good if the price is low.'], ['COMMON', 'Buy it to wear it.']] as const).map(([t, d]) => <div key={t}><dt><TierTag tier={t} /></dt><dd>{d}</dd></div>)}</dl></Section>
      </div>
      <div><Section title="Every feature"><Faq items={MORE} /></Section><Section title="Fix a problem"><Faq items={FIX} /></Section></div>
    </div>
  </Page>
);
