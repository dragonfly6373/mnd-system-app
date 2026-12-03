// Fails the build when the development-only access-token form (SYS-007) reached the production bundle.
// Runs after `npm run build` (npm "postbuild" hook). Reads dist/ only.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const MARKERS = ['DEV-ONLY-ACCESS-TOKEN-FORM', 'Development sign-in.'];
const root = process.argv[2] ?? 'dist';

function* files(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* files(path);
    else if (/\.(js|html|css)$/.test(name)) yield path;
  }
}

const hits = [];
for (const file of files(root)) {
  const text = readFileSync(file, 'utf8');
  for (const marker of MARKERS) if (text.includes(marker)) hits.push(`${file}: ${marker}`);
}
if (hits.length) {
  console.error(`The dev-only sign-in adapter is in the production bundle:\n${hits.join('\n')}`);
  process.exit(1);
}
console.log(`check-dist-dev-adapter: ${root}/ has no dev-only sign-in code.`);
