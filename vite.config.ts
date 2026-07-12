import netlify from '@netlify/vite-plugin-tanstack-start';
import tailwindcss from '@tailwindcss/vite';
import { devtools } from '@tanstack/devtools-vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import viteReact from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const config = defineConfig({
  // dedupe: @formkit/auto-animate/react ships its own React import; without this
  // Vite can pre-bundle a second React copy and its hooks hit a null dispatcher.
  resolve: { tsconfigPaths: true, dedupe: ['react', 'react-dom'] },
  plugins: [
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
