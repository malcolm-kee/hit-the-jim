// One-off: vendor the Google Fonts (Fraunces + Manrope + Press Start 2P) used in styles.css so the
// app renders its brand type with zero network. Keeps only latin + latin-ext subsets.
// Run with: node scripts/fetch-fonts.mjs   (then the script + its output are committed)
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const CSS_URL =
  'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,700&family=Manrope:wght@400;500;600;700;800&family=Press+Start+2P&display=swap';
const UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';
const KEEP = new Set(['latin', 'latin-ext']);
const OUT_DIR = resolve('public/fonts');

const css = await (await fetch(CSS_URL, { headers: { 'User-Agent': UA } })).text();

// Each @font-face is preceded by a `/* subset */` comment.
const blocks = css.split('/*').slice(1);
const kept = [];
const files = new Map(); // localName -> remote url

for (const raw of blocks) {
  const subset = raw.slice(0, raw.indexOf('*/')).trim();
  if (!KEEP.has(subset)) continue;
  const block = raw.slice(raw.indexOf('*/') + 2);
  const family = /font-family:\s*'([^']+)'/.exec(block)?.[1];
  const weight = /font-weight:\s*(\d+)/.exec(block)?.[1];
  const url = /url\((https:[^)]+\.woff2)\)/.exec(block)?.[1];
  if (!family || !weight || !url) continue;
  const slug = family.toLowerCase().replaceAll(/\s+/g, '-');
  const local = `${slug}-${weight}-${subset}.woff2`;
  files.set(local, url);
  kept.push(block.replace(/url\(https:[^)]+\.woff2\)/, `url('/fonts/${local}')`).trim());
}

await mkdir(OUT_DIR, { recursive: true });
for (const [local, url] of files) {
  const buf = Buffer.from(
    await (await fetch(url, { headers: { 'User-Agent': UA } })).arrayBuffer(),
  );
  await writeFile(resolve(OUT_DIR, local), buf);
  console.log(`saved ${local} (${buf.length} bytes)`);
}

const banner =
  '/* Vendored from Google Fonts (latin + latin-ext) by scripts/fetch-fonts.mjs.\n   Self-hosted so the PWA renders brand type with zero network. */\n';
await writeFile(resolve('src/fonts.css'), banner + kept.join('\n') + '\n');
console.log(`\nwrote src/fonts.css with ${kept.length} @font-face rules`);
