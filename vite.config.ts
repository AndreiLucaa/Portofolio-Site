import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

/*
 * GitHub Pages serves the root of the main branch, so the finished site is
 * built there, next to its source in site/.
 */
export default defineConfig({
  root: 'site',
  base: './', // works under /Portofolio-Site/
  plugins: [react()],
  build: { outDir: '..', emptyOutDir: false, chunkSizeWarningLimit: 1000 },
});
