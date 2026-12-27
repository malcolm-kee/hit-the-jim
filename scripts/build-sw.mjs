import { resolve } from 'node:path';

// Generate the service worker AFTER the full Vite build. TanStack Start's SPA build
// emits the shell (_shell.html) during a prerender phase that runs after the client
// bundle, so the SW must be built over the final dist/client to precache the shell +
// every hashed asset. Workbox's generateSW produces the precache manifest for us.
import { generateSW } from 'workbox-build';

const GLOB_DIR = 'dist/client';
const IS_ZH_BUILD = process.env.VITE_LOCALE === 'zh';

const { count, size, warnings, filePaths } = await generateSW({
  globDirectory: GLOB_DIR,
  // Precache the whole app shell: code, styles, the prerendered HTML shell,
  // self-hosted fonts, sprites, icons and the manifest. (The app is local-first — all
  // workout data lives in IndexedDB — so there is nothing else to runtime-cache.)
  globPatterns: ['**/*.{js,css,html,woff2,png,webp,svg,ico,webmanifest}'],
  // Only precache the CJK pixel font in Chinese builds so English installs stay lean.
  globIgnores: IS_ZH_BUILD ? [] : ['fonts/ark-pixel-*'],
  swDest: resolve(GLOB_DIR, 'sw.js'),
  // Offline deep-links: serve the prerendered SPA shell for any navigation, then
  // the client router renders the route from IndexedDB.
  navigateFallback: '/_shell.html',
  // Don't treat asset requests (anything with a file extension) as navigations.
  navigateFallbackDenylist: [/\/[^/?]+\.[^/?]+$/],
  // autoUpdate: a new SW activates and takes control immediately, so a stale shell
  // never lingers. The client (src/routes/__root.tsx) reloads once on controllerchange.
  skipWaiting: true,
  clientsClaim: true,
  cleanupOutdatedCaches: true,
  // Fonts/JS chunks can exceed the 2 MiB default; precache them anyway.
  maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
});

for (const w of warnings) console.warn('[build-sw]', w);
console.log(
  `[build-sw] precached ${count} files (${(size / 1024).toFixed(0)} KiB) → ${filePaths
    .map((p) => p.replace(`${process.cwd()}/`, ''))
    .join(', ')}`,
);
