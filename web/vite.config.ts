import fs from 'node:fs';
import path from 'node:path';
import { brotliCompressSync, gzipSync } from 'node:zlib';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const server = 'http://localhost:3000';

const OUT = path.resolve(import.meta.dirname, '../public');

/** Writes .br and .gz beside each text file, for server/http/static.ts (browsers only ask for br over https). */
function precompress(): Plugin {
  return {
    name: 'precompress',
    apply: 'build',
    closeBundle() {
      for (const dir of ['assets', 'avatars', 'maps']) {
        const folder = path.join(OUT, dir);
        if (!fs.existsSync(folder)) continue;
        for (const f of fs.readdirSync(folder).filter((x) => /\.(js|css|svg)$/.test(x))) {
          const file = path.join(folder, f);
          const raw = fs.readFileSync(file);
          fs.writeFileSync(`${file}.br`, brotliCompressSync(raw));
          fs.writeFileSync(`${file}.gz`, gzipSync(raw, { level: 9 }));
        }
      }
    },
  };
}

export default defineConfig({
  root: import.meta.dirname,
  plugins: [react(), precompress()],
  build: {
    outDir: OUT,
    emptyOutDir: true,
    manifest: true,
    // the CSP allows fonts from 'self' only: a tiny font subset must stay a file, never a data: URL
    assetsInlineLimit: (file) => (/\.woff2?$/.test(file) ? false : undefined),
  },
  server: {
    proxy: {
      '/api': server,
      '/uploads': server,
      '/socket.io': { target: server, ws: true },
    },
  },
});
