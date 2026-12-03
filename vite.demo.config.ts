import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

// Local, Reddit-free demo build: aliases '@devvit/web/client' to a mock and
// serves the real game service from the browser. Output: demo-dist/
export default defineConfig({
  root: fileURLToPath(new URL('./demo', import.meta.url)),
  base: './',
  plugins: [react()],
  resolve: { alias: { '@devvit/web/client': fileURLToPath(new URL('./demo/devvitClientMock.ts', import.meta.url)) } },
  build: {
    outDir: fileURLToPath(new URL('./demo-dist', import.meta.url)),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        index: fileURLToPath(new URL('./demo/index.html', import.meta.url)),
        game: fileURLToPath(new URL('./demo/game.html', import.meta.url)),
        splash: fileURLToPath(new URL('./demo/splash.html', import.meta.url)),
      },
    },
  },
  server: { port: 5173, host: '127.0.0.1' },
  preview: { port: 4173, host: '127.0.0.1' },
});
