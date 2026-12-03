// Report-only bundle size check for the SAD §17 budget (initial JS <= 200 kB gzip; lazy route chunk <= 80 kB gzip).
// Run `npm run build` first. Always exits 0 unless dist/ is missing; the budgets are enforced in SYS-034.
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const ASSETS = new URL('../dist/assets/', import.meta.url);
if (!existsSync(ASSETS)) {
  console.error('dist/assets not found: run `npm run build` first.');
  process.exit(1);
}
const kb = (bytes) => (bytes / 1024).toFixed(1);
const index = readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8');
const initial = new Set([...index.matchAll(/(?:src|href)="\/assets\/([^"]+\.js)"/g)].map((m) => m[1]));
let initialTotal = 0;
for (const file of readdirSync(ASSETS).filter((f) => f.endsWith('.js')).sort()) {
  const gz = gzipSync(readFileSync(new URL(file, ASSETS))).length;
  const isInitial = initial.has(file);
  if (isInitial) initialTotal += gz;
  const budget = isInitial ? '' : ' (lazy chunk, budget 80 kB)';
  console.log(`${isInitial ? 'initial' : 'chunk  '} ${file}: ${kb(gz)} kB gzip${budget}`);
}
const verdict = initialTotal / 1024 <= 200 ? 'within' : 'OVER';
console.log(`initial JS total: ${kb(initialTotal)} kB gzip, ${verdict} the 200 kB budget (report only)`);
