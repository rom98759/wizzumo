import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve, dirname } from 'path';
import { existsSync, renameSync, rmdirSync } from 'fs';

// Voir le commentaire dans vite.host.config.js : même raison pour root=admin-app
// (et non player-app/) et pour le plugin flattenHtml en sortie de build.
function flattenHtml() {
  return {
    name: 'flatten-player-html',
    closeBundle() {
      const nested = resolve(__dirname, '../public/player-app/index.html');
      const flat = resolve(__dirname, '../public/index.html');
      if (existsSync(nested)) {
        renameSync(nested, flat);
        rmdirSync(dirname(nested));
      }
    }
  };
}

export default defineConfig({
  root: __dirname,
  plugins: [react(), flattenHtml()],
  base: '/',
  build: {
    outDir: '../public',
    assetsDir: 'assets/player',
    emptyOutDir: false,
    rollupOptions: {
      input: resolve(__dirname, 'player-app/index.html')
    }
  },
  server: {
    open: '/player-app/index.html',
    proxy: {
      '/api': 'http://localhost:3000',
      '/uploads': 'http://localhost:3000',
      '/css': 'http://localhost:3000',
      '/socket.io': { target: 'http://localhost:3000', ws: true }
    }
  }
});
