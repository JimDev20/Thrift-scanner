# Ukay Scout

An offline scanner for thrift (*ukay-ukay*) tags. It reads a tag with the phone camera, shows the brand, its possible
editions and a rough PHP resale range, then tracks finds, outfits and shops. No account, no server, no cost.

It is a web app that installs on iPhone and Android, and an Android app built with Capacitor.

## Run it

```
npm install
npm run dev
```

The camera and location need `localhost` or an `https` address.

| Command | What it does |
| --- | --- |
| `npm run build` | Builds the site into `dist/`, ready for any static host |
| `npm test` | Tests matching, shops, metrics, storage and backups |
| `npm run preview` then `npm run e2e` | Tests the built app in Chrome: flows, eight screen sizes, real tag reading, offline |
| `npm run android` | Builds and copies the app into `android/` |

## Get the APK

To build it on a computer with Android Studio: `npm run android`, then open the `android` folder.

## Where things are

- `src/data/brands.ts`: brands, editions, clues and price estimates. Edit prices here.
- `src/lib/`: tag matching, shop matching, metrics, storage. `metrics.ts` is the only place numbers are computed.
- `src/screens/`, `src/ui/`: the interface.
- `src/sw.js`: offline support. OCR files are copied from `node_modules` at build time.

Prices are hand-written estimates, not market data. Brand names belong to their owners.
