import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve, dirname } from 'path';
import { existsSync, renameSync, rmdirSync } from 'fs';

// Root = admin-app (comme vite.config.js) et non host-app/ : un <script src="../src/...">
// dans host-app/host.html ne peut pas être servi par le dev server si root=host-app,
// car l'URL devrait remonter au-dessus de la racine servie (`../src/...` depuis
// `/host.html` redevient `/src/...`, un chemin qui n'existe pas sous ce root). Avec
// root=admin-app, `/host-app/host.html` sert la page et `../src/...` résout bien vers
// `/src/...` sous ce même root.
// Contrepartie en build : Vite nomme le HTML de sortie d'après son chemin relatif à
// root, donc il atterrit dans `public/host-app/host.html` au lieu de `public/host.html`
// — le plugin flattenHtml le remonte d'un niveau après coup (sans toucher son contenu,
// les assets étant référencés en absolu via `base: '/'`).
function flattenHtml() {
  return {
    name: 'flatten-host-html',
    closeBundle() {
      const nested = resolve(__dirname, '../public/host-app/host.html');
      const flat = resolve(__dirname, '../public/host.html');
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
    assetsDir: 'assets/host',
    emptyOutDir: false,
    rollupOptions: {
      input: resolve(__dirname, 'host-app/host.html')
    }
  },
  server: {
    open: '/host-app/host.html',
    proxy: {
      '/api': 'http://localhost:3000',
      '/uploads': 'http://localhost:3000',
      '/css': 'http://localhost:3000',
      '/socket.io': { target: 'http://localhost:3000', ws: true }
    }
  }
});
