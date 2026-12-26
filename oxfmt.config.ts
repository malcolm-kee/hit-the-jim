import { defineConfig } from 'oxfmt';

export default defineConfig({
  ignorePatterns: ['src/routeTree.gen.ts', 'src/paraglide/**', 'netlify.toml'],
  printWidth: 100,
  singleQuote: true,
  sortImports: true,
  semi: true,
});
