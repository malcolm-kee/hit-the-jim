import { defineConfig } from '@inlang/paraglide-js';

export default defineConfig({
  outdir: './src/paraglide',
  // Physical per-message files keep `src/paraglide/` importable from Vitest, Storybook,
  // and `tsc` after a Vite build (unlike Vite's default `virtual-modules` layout), while
  // still enabling full per-message & per-locale tree-shaking in production builds.
  outputStructure: 'message-modules',
  emitTsDeclarations: true,
  strategy: ['globalVariable', 'baseLocale'],
  disableAsyncLocalStorage: true,
  // Matches Paraglide's built-in static-locale contract: Vite injects
  // `globalThis.__PARAGLIDE_STATIC_LOCALE__` via `define` so Rolldown constant-folds
  // and tree-shakes away unused locales in each domain build, while Vitest leaves it
  // undefined and falls back to `globalVariable` / `baseLocale`.
  experimentalStaticLocale: '/** @type {any} */ (globalThis).__PARAGLIDE_STATIC_LOCALE__',
});
