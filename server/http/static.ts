import fs from 'node:fs';
import path from 'node:path';
import express, { type RequestHandler, type Response } from 'express';

const FILE = /^\/(assets|avatars|maps|music)\/[\w.-]+$/;
const TEXT_EXT = new Set(['.js', '.css', '.svg']);
/** What the build writes beside each text file (web/vite.config.ts), smallest first. */
const ENCODINGS = [['br', '.br'], ['gzip', '.gz']] as const;

function cacheFor(res: Response, url: string): void {
  // Vite puts a hash of the content in the names under /assets: a new version is a new address.
  // The other folders keep their names, so they are checked again after a day.
  res.setHeader('Cache-Control', url.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'public, max-age=86400');
}

/**
 * The built web app. On a home Wi-Fi nothing sits in front of this server to compress, so the files
 * compressed at build time are sent as they are: phones get a third of the bytes at no cost per request.
 */
export function webFiles(webDir: string): RequestHandler[] {
  const compressed: RequestHandler = (req, res, next) => {
    if ((req.method !== 'GET' && req.method !== 'HEAD') || !FILE.test(req.path) || !TEXT_EXT.has(path.extname(req.path))) return next();
    res.vary('Accept-Encoding');
    const file = path.join(webDir, req.path);
    const found = ENCODINGS.find(([name, ext]) => req.acceptsEncodings(name) && fs.existsSync(file + ext));
    if (!found) return next();
    res.type(path.extname(file)).setHeader('Content-Encoding', found[0]);
    cacheFor(res, req.path);
    res.sendFile(file + found[1], { acceptRanges: false, cacheControl: false });
  };
  const plain = express.static(webDir, {
    index: 'index.html',
    setHeaders: (res: Response, file) => {
      const url = `/${path.relative(webDir, file).split(path.sep).join('/')}`;
      if (FILE.test(url)) cacheFor(res, url);
    },
  });
  return [compressed, plain];
}
