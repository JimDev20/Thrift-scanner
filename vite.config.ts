import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';

/** Writes sw.js with the exact list of built files, so the whole app opens with no signal. */
function offline(): Plugin {
  return {
    name: 'offline-sw',
    apply: 'build',
    generateBundle(_, bundle) {
      const built = Object.keys(bundle).filter((f) => !f.endsWith('.map') && f !== 'index.html');
      const pub = readdirSync('public').filter((f) => /\.(png|svg|webmanifest)$/.test(f));
      const files = ['./', ...built, ...pub];
      const h = createHash('sha256').update(files.join());
      h.update(readFileSync('index.html'));
      for (const f of pub) h.update(readFileSync(`public/${f}`));
      const src = readFileSync('src/sw.js', 'utf8');
      h.update(src);
      this.emitFile({
        type: 'asset', fileName: 'sw.js',
        source: src.replace('__FILES__', JSON.stringify(files)).replace('__VERSION__', h.digest('hex').slice(0, 10)),
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwind(), offline()],
  build: { target: ['es2019', 'chrome74', 'safari14'], chunkSizeWarningLimit: 900 },
  test: { include: ['tests/**/*.test.ts'] },
} as never);
