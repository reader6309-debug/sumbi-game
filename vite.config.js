import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  base: process.env.PAGES ? '/sumbi-game/' : '/',
  build: {
    chunkSizeWarningLimit: 2000,
    target: 'esnext',
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        game3d: resolve(import.meta.dirname, 'game3d.html'),
        cave: resolve(import.meta.dirname, 'cave.html'),
      },
    },
  },
});
