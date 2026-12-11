import { defineConfig } from 'vitest/config';

// `npm test` runs everything in tests/: quick checks of the course data and translations,
// then the API tests, which start a local copy of the site with a throwaway database.
export default defineConfig({
  test: { include: ['tests/**/*.test.ts'], environment: 'node', testTimeout: 30_000, hookTimeout: 120_000, fileParallelism: false },
});
