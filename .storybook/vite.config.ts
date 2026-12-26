import tailwindcss from '@tailwindcss/vite';
import viteReact from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Dedicated Storybook Vite config — deliberately omits tanstackStart, devtools,
// and netlify plugins used by the app build, matching vitest.config.ts.
export default defineConfig({
  resolve: { tsconfigPaths: true, dedupe: ['react', 'react-dom'] },
  plugins: [tailwindcss(), viteReact()],
});
