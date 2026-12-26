import { paraglideVitePlugin } from '@inlang/paraglide-js';
import viteReact from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// Dedicated test config — deliberately omits the tanstackStart plugin (which is
// for the app build/dev, not unit tests). The `#/` import alias resolves via the
// package.json "imports" field, which Vite/Vitest honour natively.
export default defineConfig({
  plugins: [paraglideVitePlugin({ project: './project.inlang' }), viteReact()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
