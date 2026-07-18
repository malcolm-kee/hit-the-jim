import { defineConfig } from 'oxfmt';

export default defineConfig({
  ignorePatterns: ['src/routeTree.gen.ts'],
  printWidth: 100,
  singleQuote: true,
  sortImports: true,
  semi: true,
});
