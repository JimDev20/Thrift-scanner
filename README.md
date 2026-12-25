# ThriftScan Offline

An offline scanner for thrift (*ukay-ukay*) tags. It reads a tag with the phone camera, shows the brand, its possible
editions and a rough PHP resale range, then tracks finds and shops. No account, no server, no cost.

It is a web app that installs on iPhone and Android, and an Android app built with Capacitor.

**Open it: https://jimdev20.github.io/Thrift-scanner/**

## Install it

The website version is recommended, because it updates itself.

- **Android:** open the link in Chrome, tap the **⋮** menu, then **Install app** or **Add to Home screen**.
- **iPhone:** open the link in Safari, tap **Share**, then **Add to Home Screen**.
- **Android APK:** see [Get the APK](#get-the-apk).

## Use it

1. **Get ready:** while online, tap **Get scanning files** (about 7 MB) so scanning works with no signal. Then enter your
   body measurements.
2. **Scan a tag:** on **Scan**, tap **Open camera**, fit the brand name inside the box and tap **Scan tag**. You can also
   use a photo or search by name.
3. **Save a find:** type the price you paid and tap **Sure Buy**.
4. **Check the size:** in **Will It Fit?**, lay the piece flat, measure it once and type the number. The app says if it is
   too tight, a good fit or loose on you. It works offline.
5. **Back up:** **Settings > Export backup** saves your data to a file.

## AI search (optional, online)

The AI features use Google Gemini with **your own free key**. The app has no key of its own.

1. Get a key at [Google AI Studio](https://aistudio.google.com/apikey).
2. Paste it in **Settings > AI search key**.
3. Point at a tag or piece and tap **AI search (online)** once. It takes one photo, so you can lower your phone. You get the likely brand, piece, years and things to check.

Answers are guesses, so check the tag before you pay. Google limits how many free searches you can make.

## Privacy

- Finds, shops, measurements and photos are stored only on your device. Tag scanning runs on the device too.
- The key is stored unencrypted on your device and sent only to Google. It is never put in links or backups. **Remove
  saved key** or **Delete all data** erases it.
- A photo goes to Google only when you tap an AI button. On the free plan, Google may use it to improve its products and
  people may review it, so keep faces and private things out. Google requires users to be 18 or older, and does not
  allow the free plan for app users in the EEA, Switzerland or the UK.
- **Show photos** and AI results send the brand and piece name to Openverse and Wikimedia Commons. **Show streets** on the
  map loads map images from OpenStreetMap for the area shown.

## Run it on a computer

```
npm install
npm run dev
```

The camera and location need `localhost` or an `https` address.

| Command | What it does |
| --- | --- |
| `npm run build` | Builds the site into `dist/`, ready for any static host |
| `npm test` | Tests matching, shops, metrics, storage, backups, photos and AI answers |
| `npm run preview` then `npm run e2e` | Tests the built app in Chrome: flows, eight screen sizes, real tag reading, offline, and AI features with stand-in answers |
| `npm run android` | Builds and copies the app into `android/` |

## Get the APK

1. Download [thriftscan.apk](https://jimdev20.github.io/Thrift-scanner/thriftscan.apk). It needs Android 8 or newer.
2. Open it. If the phone asks, allow your browser to install unknown apps, then tap **Install**.
3. Later versions install straight over this one and keep your data.

**Coming from version 1.3 or older?** Those used temporary keys, so an update failed with "App not installed". From 1.4 the
app has a permanent key and a new app id, so it installs beside the old one. To move your finds: in the old app use
**Settings > Export backup**, in the new one **Settings > Import backup**, check your finds, then uninstall the old app.

**Still "App not installed" (Oppo, Realme and others)?** Download the file again in case it was cut off, and check that there is
free storage. If it still fails, use the website version above.

Every push to `main` builds a signed APK (**Actions > Android APK > `thriftscan-apk`**), then installs it on Android 10, 12, 14 and
15 emulators beside version 1.3 and over version 1.4, opens it with no network and updates it in place. The signing key is kept in GitHub's encrypted
secrets and is never in this repository.

To build it on a computer with Android Studio: `npm run android`, then open the `android` folder. Your own build is unsigned or
signed with your own debug key, so it cannot update the published app.

## Where things are

- `src/data/brands.ts`: brands, editions, clues and price estimates. Edit prices here.
- `src/data/years.ts`: when an edition was made, with the page that says so.
- `src/data/directory.json`: about 2,500 more brands with country and founding year from Wikidata (CC0), with no prices.
  Built by `scripts/directory.py`.
- `src/lib/`: tag matching, shop matching, metrics, storage. `metrics.ts` is the only place numbers are computed.
- `src/screens/`, `src/ui/`, `src/app.css`: the interface.
- `scripts/icons.mjs`: draws the logo, app icons and opening screens from one shape.
- `src/lib/ai.ts`: optional online search with the user's own Gemini key. No key is in this repository. The key is stored only on the device and sent only to Google.
- `src/lib/fit.ts`: compares a piece's flat measurements with your body.
- `src/lib/freephotos.ts`: free-licensed photos from Openverse and Wikimedia Commons, shown with credit and never stored.
- `src/sw.js`: offline support. OCR files are copied from `node_modules` at build time.

Prices are hand-written estimates, not market data. Brand names belong to their owners.
