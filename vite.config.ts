import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { paraglideVitePlugin } from '@inlang/paraglide-js';
import netlify from '@netlify/vite-plugin-tanstack-start';
import tailwindcss from '@tailwindcss/vite';
import { devtools } from '@tanstack/devtools-vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import viteReact from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

const SUPPORTED_LOCALES = ['en', 'zh'] as const;
type BuildLocale = (typeof SUPPORTED_LOCALES)[number];

function resolveBuildLocale(): BuildLocale {
  const raw = process.env.VITE_LOCALE ?? 'en';
  if ((SUPPORTED_LOCALES as readonly string[]).includes(raw)) {
    return raw as BuildLocale;
  }
  throw new Error(
    `Unsupported VITE_LOCALE="${raw}". Expected one of: ${SUPPORTED_LOCALES.join(', ')}`,
  );
}

/**
 * Rewrites the static PWA manifest for the target build locale so a separate-domain
 * Chinese deploy ships localized install metadata (`name`, `short_name`, `description`)
 * before `scripts/build-sw.mjs` hashes and precaches `dist/client/manifest.webmanifest`.
 */
function localizeManifestPlugin(locale: BuildLocale): Plugin {
  const localize = (rawManifest: string) => {
    const manifest = JSON.parse(rawManifest) as Record<string, unknown>;
    const messages = JSON.parse(
      readFileSync(resolve(process.cwd(), `messages/${locale}.json`), 'utf8'),
    ) as Record<string, unknown>;
    if (typeof messages.appName === 'string') {
      manifest.name = messages.appName;
      manifest.short_name = messages.appName;
    }
    if (typeof messages.appDescription === 'string') {
      manifest.description = messages.appDescription;
    }
    return JSON.stringify(manifest, null, 2) + '\n';
  };

  return {
    name: 'localize-pwa-manifest',
    configureServer(server) {
      server.middlewares.use('/manifest.webmanifest', (_req, res) => {
        const raw = readFileSync(resolve(process.cwd(), 'public/manifest.webmanifest'), 'utf8');
        res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
        res.end(localize(raw));
      });
    },
    closeBundle() {
      const distManifestPath = resolve(process.cwd(), 'dist/client/manifest.webmanifest');
      try {
        const raw = readFileSync(distManifestPath, 'utf8');
        writeFileSync(distManifestPath, localize(raw), 'utf8');
      } catch {
        // Only runs when dist/client/manifest.webmanifest was emitted (client build).
      }
    },
  };
}

const buildLocale = resolveBuildLocale();

const config = defineConfig({
  define: {
    'globalThis.__PARAGLIDE_STATIC_LOCALE__': JSON.stringify(buildLocale),
  },
  // dedupe: @formkit/auto-animate/react ships its own React import; without this
  // Vite can pre-bundle a second React copy and its hooks hit a null dispatcher.
  resolve: { tsconfigPaths: true, dedupe: ['react', 'react-dom'] },
  plugins: [
    paraglideVitePlugin({
      project: './project.inlang',
    }),
    localizeManifestPlugin(buildLocale),
    devtools(),
    tailwindcss(),
    tanstackStart({
      // SPA mode: prerender a static "shell" (src/routes/__root.tsx shellComponent)
      // to /_shell.html and bootstrap the app on the client. Server functions still
      // work; deploy is just static assets behind a CDN with 404 -> shell rewrites.
      spa: {
        enabled: true,
      },
    }),
    viteReact(),
    netlify(),
    // NOTE: the service worker is NOT generated here. TanStack Start's SPA build
    // emits the shell (_shell.html) during a *prerender* phase that runs after the
    // client bundle, and vite-plugin-pwa's in-build SW generation does not fire in
    // that multi-environment pipeline. Instead `scripts/build-sw.mjs` runs Workbox's
    // generateSW over the final dist/client as a post-build step (see package.json).
  ],
});

export default config;
