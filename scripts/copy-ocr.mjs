// Copies the OCR engine out of node_modules so the app never calls a CDN.
// The language file keeps its gzip bytes but loses the .gz name: Android strips
// that extension when packaging, and tesseract.js detects gzip by content.
import { cpSync, mkdirSync } from 'node:fs';
mkdirSync('public/ocr', { recursive: true });
const c = (a, b) => cpSync(`node_modules/${a}`, `public/ocr/${b}`);
c('tesseract.js/dist/worker.min.js', 'worker.min.js');
for (const v of ['lstm', 'simd-lstm', 'relaxedsimd-lstm'])
  c(`tesseract.js-core/tesseract-core-${v}.wasm.js`, `tesseract-core-${v}.wasm.js`);
c('@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', 'eng.traineddata');
