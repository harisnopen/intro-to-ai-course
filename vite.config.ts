import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

// `npm run dev:ui` serves the app with hot reload and forwards /api to `wrangler dev`.
export default defineConfig({
  plugins: [preact()],
  build: { outDir: 'dist', sourcemap: true },
  server: { proxy: { '/api': 'http://localhost:8787' } },
});
