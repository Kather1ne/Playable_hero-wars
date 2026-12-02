// Prints the size of dist/index.html against common ad network limits
// and fails the build on external requests, which networks reject.
import { readFileSync, statSync } from 'node:fs';

const file = new URL('../dist/index.html', import.meta.url);
const bytes = statSync(file).size;
const html = readFileSync(file, 'utf8');
const mb = (n) => (n / 1024 / 1024).toFixed(2) + ' MB';

const LIMITS = [
  ['Google Ads', 5],
  ['Meta (FB/IG)', 5],
  ['AppLovin', 5],
  ['Unity Ads', 5],
  ['ironSource', 5],
  ['Mintegral', 5],
  ['TikTok / Pangle', 5],
  ['Strict networks (some Meta / Google placements)', 2],
];

console.log(`\ndist/index.html: ${mb(bytes)}\n`);
for (const [name, limitMb] of LIMITS) {
  const ok = bytes <= limitMb * 1024 * 1024;
  console.log(`  ${ok ? 'OK  ' : 'OVER'}  ${name.padEnd(48)} ≤ ${limitMb} MB`);
}

const external = [...html.matchAll(/(?:src|href)\s*=\s*["'](https?:)?\/\/[^"']+/gi)].map((m) => m[0]);
if (external.length) {
  console.error('\nExternal requests found (networks reject these):');
  external.forEach((e) => console.error('  ' + e));
  process.exit(1);
}
console.log('\nNo external requests. Ready to upload.\n');
