// Runs the browser tests, two at a time. Needs `npm run preview` in another window.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
mkdirSync('e2e/shots', { recursive: true });
const all = [['flows', 'finds'], ['flows', 'fit'], ['layout', 'phones'], ['scan'], ['layout', 'wide']];
const want = process.argv.slice(2);
const jobs = all.filter((j) => !want.length || want.includes(j.join(':')) || want.includes(j[0]));
let bad = 0;
const one = (j) => new Promise((ok) => {
  const t = Date.now(), p = spawn(process.execPath, [`e2e/${j[0]}.mjs`, ...j.slice(1)]); let out = '';
  const kill = setTimeout(() => { out += '\nTIMED OUT'; p.kill(); }, 150000);
  p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; });
  p.on('close', (c) => { clearTimeout(kill); if (c) bad++; writeFileSync(`e2e/shots/${j.join('-')}.log`, out);
    console.log(`== ${j.join(' ')}: ${c ? 'FAILED' : 'passed'}, ${(out.match(/^ok/gm) ?? []).length} checks ok, ${Math.round((Date.now() - t) / 1000)} s`); const rest = out.split('\n').filter((l) => l && !l.startsWith('ok')).slice(0, 40).join('\n'); if (c) console.log(rest); ok(); });
});
const lane = async () => { for (let j; (j = jobs.shift());) await one(j); };
await Promise.all([lane(), lane()]);
process.exit(bad ? 1 : 0);
