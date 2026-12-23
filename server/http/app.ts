import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import express, { type ErrorRequestHandler, type Request, type Response } from 'express';
import multer from 'multer';
import type { Config } from '../config.ts';
import { quizVersion, type QuizStore } from '../store/quizStore.ts';
import { cleanFolder } from '../../shared/folders.ts';
import type { HistoryStore } from '../store/historyStore.ts';
import type { Auth } from './auth.ts';
import type { RoomSummary } from '../net/rooms.ts';
import type { Screens } from '../net/sockets.ts';
import { webFiles } from './static.ts';
import { createRateLimiter } from './rateLimit.ts';
import { isLanHost, joinSuggestion, lanBase } from './joinUrl.ts';

const LOGIN_LIMIT = 5;
const LOGIN_WINDOW_MS = 60_000;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const MAX_UPLOAD_BYTES = 200 * 1024 * 1024;
// SVG is excluded on purpose: it can carry scripts
const UPLOAD_TYPES: Record<string, { ext: string; kind: 'image' | 'video' | 'audio' }> = {
  'image/png': { ext: '.png', kind: 'image' },
  'image/jpeg': { ext: '.jpg', kind: 'image' },
  'image/gif': { ext: '.gif', kind: 'image' },
  'image/webp': { ext: '.webp', kind: 'image' },
  'video/mp4': { ext: '.mp4', kind: 'video' },
  'video/webm': { ext: '.webm', kind: 'video' },
  'audio/mpeg': { ext: '.mp3', kind: 'audio' },
  'audio/mp3': { ext: '.mp3', kind: 'audio' },
  'audio/ogg': { ext: '.ogg', kind: 'audio' },
  'audio/wav': { ext: '.wav', kind: 'audio' },
  'audio/x-wav': { ext: '.wav', kind: 'audio' },
  'audio/wave': { ext: '.wav', kind: 'audio' },
  'audio/mp4': { ext: '.m4a', kind: 'audio' },
  'audio/x-m4a': { ext: '.m4a', kind: 'audio' },
  'audio/webm': { ext: '.weba', kind: 'audio' },
};
const KIND_OF_EXT: Record<string, 'image' | 'video' | 'audio'> = Object.fromEntries(Object.values(UPLOAD_TYPES).map((t) => [t.ext, t.kind]));
const ascii = (b: Buffer, from: number, to: number) => b.subarray(from, to).toString('latin1');
const isEbml = (b: Buffer) => b.subarray(0, 4).equals(Buffer.from('1a45dfa3', 'hex'));
const isIsoMedia = (b: Buffer) => ascii(b, 4, 8) === 'ftyp';
// What the first bytes of each accepted type must be: the declared type alone is the browser's word.
const SIGNATURES: Record<string, (b: Buffer) => boolean> = {
  '.png': (b) => b.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')),
  '.jpg': (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  '.gif': (b) => ['GIF87a', 'GIF89a'].includes(ascii(b, 0, 6)),
  '.webp': (b) => ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 12) === 'WEBP',
  '.mp4': isIsoMedia,
  '.m4a': isIsoMedia,
  '.webm': isEbml,
  '.weba': isEbml,
  '.mp3': (b) => ascii(b, 0, 3) === 'ID3' || (b[0] === 0xff && ((b[1] ?? 0) & 0xe0) === 0xe0),
  '.ogg': (b) => ascii(b, 0, 4) === 'OggS',
  '.wav': (b) => ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 12) === 'WAVE',
};
const MEDIA_NAME = /^[0-9a-f-]{36}\.(png|jpg|gif|webp|mp4|webm|mp3|ogg|wav|m4a|weba)$/;

function readHead(file: string): Buffer {
  const fd = fs.openSync(file, 'r');
  try {
    const b = Buffer.alloc(12);
    const n = fs.readSync(fd, b, 0, 12, 0);
    return b.subarray(0, n);
  } finally {
    fs.closeSync(fd);
  }
}

// Inline styles stay allowed: React sets per-element style attributes (answer colours, scaled previews).
// Images, videos and sounds may come from any web address a quiz author pasted.
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https: http:",
  "media-src 'self' https: http:",
  // YouTube videos play in the no-cookie player only; the TV needs internet for them.
  "frame-src https://www.youtube-nocookie.com",
  "connect-src 'self'",
  "font-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');
const SPA_ROUTES = ['/host', '/host/*', '/admin', '/admin/*'];

export type AppDeps = { cfg: Config; quizzes: QuizStore; history: HistoryStore; auth: Auth; rooms: () => RoomSummary[]; endRoom?: (code: string) => boolean; screens?: Screens };

export function createApp({ cfg, quizzes, history, auth, rooms, endRoom, screens }: AppDeps): express.Express {
  const app = express();
  app.set('trust proxy', cfg.trustProxy);
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('Content-Security-Policy', CSP);
    next();
  });
  app.use(express.json({ limit: '1mb' }));

  const loginLimiter = createRateLimiter(LOGIN_LIMIT, LOGIN_WINDOW_MS);
  const admin = auth.requireAdmin;

  // ---- players' address ----
  // Inside Docker the server cannot see the PC's Wi-Fi address, but a phone that reached it by IP
  // tells it in its Host header: the most recent ones become suggestions for the launch dialog.
  const seenHosts: string[] = [];
  app.use((req, _res, next) => {
    const host = req.headers.host ?? '';
    if (isLanHost(host)) {
      const base = `${req.protocol}://${host}`;
      const i = seenHosts.indexOf(base);
      if (i !== 0) {
        if (i > 0) seenHosts.splice(i, 1);
        seenHosts.unshift(base);
        seenHosts.length = Math.min(seenHosts.length, 5);
      }
    }
    next();
  });
  app.get('/api/network', admin, (req, res) => {
    res.json(
      joinSuggestion({
        publicUrl: cfg.publicUrl,
        origin: req.get('origin') ?? `${req.protocol}://${req.headers.host ?? ''}`,
        seen: seenHosts,
        // the port this request came in on: the configured one can be 0 (any free port)
        lan: lanBase(os.networkInterfaces(), req.socket.localPort ?? cfg.port, cfg.inDocker),
      }),
    );
  });

  // ---- session ----
  app.get('/api/session', (req, res) => {
    res.json({ authRequired: auth.authRequired, authenticated: auth.allowed(req.headers.cookie) });
  });
  app.post('/api/login', (req, res) => {
    if (!loginLimiter.hit(req.ip ?? 'unknown')) return void res.status(429).json({ error: 'rate_limited' });
    if (!auth.checkPassword(req.body?.password)) return void res.status(401).json({ error: 'auth' });
    res.setHeader('Set-Cookie', auth.sessionCookie(req.secure)).status(204).end();
  });
  app.post('/api/logout', (_req, res) => {
    res.setHeader('Set-Cookie', auth.clearCookie()).status(204).end();
  });

  // ---- quizzes ----
  const param = (req: Request) => String(req.params.id ?? '');
  const create = (req: Request, res: Response) => {
    const r = quizzes.create(req.body);
    if (!r.ok) return void res.status(400).json({ issues: r.issues });
    res.status(201).setHeader('ETag', quizVersion(r.quiz)).json(r.quiz);
  };

  app.get('/api/quizzes', admin, (_req, res) => void res.json(quizzes.list()));
  app.post('/api/quizzes', admin, create);
  app.post('/api/quizzes/import', admin, create);
  app.get('/api/quizzes/:id', admin, (req, res) => {
    const q = quizzes.get(param(req));
    if (!q) return void res.status(404).json({ error: 'not_found' });
    res.setHeader('ETag', quizVersion(q)).json(q);
  });
  app.get('/api/quizzes/:id/export', admin, (req, res) => {
    const q = quizzes.get(param(req));
    if (!q) return void res.status(404).json({ error: 'not_found' });
    const { id, ...portable } = q;
    res.setHeader('Content-Disposition', `attachment; filename="${id}.json"`);
    res.json(portable);
  });
  app.put('/api/quizzes/:id', admin, (req, res) => {
    // An editor sends the version it started from; another tab or person saving since then wins
    // the file, and this one is told so instead of silently overwriting it. No If-Match = overwrite.
    const expected = req.get('If-Match');
    const current = expected ? quizzes.get(param(req)) : null;
    if (current && quizVersion(current) !== expected) {
      return void res.status(409).setHeader('ETag', quizVersion(current)).json({ error: 'conflict', quiz: current });
    }
    const r = quizzes.update(param(req), req.body);
    if (!r) return void res.status(404).json({ error: 'not_found' });
    if (!r.ok) return void res.status(400).json({ issues: r.issues });
    res.setHeader('ETag', quizVersion(r.quiz)).json(r.quiz);
  });
  app.put('/api/quizzes/:id/folder', admin, (req, res) => {
    const raw: unknown = req.body?.folder;
    const folder = cleanFolder(raw);
    if (raw !== null && !folder) return void res.status(400).json({ error: 'folder' });
    if (!quizzes.setFolder(param(req), folder)) return void res.status(404).json({ error: 'not_found' });
    res.status(204).end();
  });
  app.delete('/api/quizzes/:id', admin, (req, res) => {
    if (!quizzes.remove(param(req))) return void res.status(404).json({ error: 'not_found' });
    res.status(204).end();
  });

  // ---- media ----
  const uploadsDir = path.join(cfg.dataDir, 'uploads');
  fs.mkdirSync(uploadsDir, { recursive: true });
  const upload = multer({
    storage: multer.diskStorage({
      destination: uploadsDir,
      filename: (_req, file, cb) => cb(null, `${randomUUID()}${UPLOAD_TYPES[file.mimetype]?.ext ?? ''}`),
    }),
    limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
    fileFilter: (_req, file, cb) => cb(null, file.mimetype in UPLOAD_TYPES),
  });
  // The form field is still called "image" although it now carries any media.
  app.post('/api/media', admin, upload.single('image'), (req, res) => {
    if (!req.file) return void res.status(400).json({ error: 'media_type' });
    const ext = path.extname(req.file.filename);
    const reject = (status: number, error: string) => {
      fs.rmSync(req.file!.path, { force: true });
      res.status(status).json({ error });
    };
    if (!SIGNATURES[ext]?.(readHead(req.file.path))) return reject(400, 'media_type');
    const type = KIND_OF_EXT[ext]!;
    if (type === 'image' && req.file.size > MAX_IMAGE_BYTES) return reject(413, 'limit_file_size');
    res.status(201).json({ url: `/uploads/${req.file.filename}`, type });
  });
  app.get('/api/media', admin, (_req, res) => {
    const usage = quizzes.mediaUsage();
    const files = fs
      .readdirSync(uploadsDir)
      .filter((f) => path.extname(f) in KIND_OF_EXT)
      .map((f) => {
        const url = `/uploads/${f}`;
        return { url, type: KIND_OF_EXT[path.extname(f)], uploadedAt: fs.statSync(path.join(uploadsDir, f)).mtimeMs, usedBy: usage.get(url) ?? [] };
      })
      .sort((a, b) => b.uploadedAt - a.uploadedAt);
    res.json(files);
  });
  // An image a quiz still shows is kept: deleting it would leave a hole in the game.
  app.delete('/api/media/:name', admin, (req, res) => {
    const name = String(req.params.name ?? '');
    const file = path.join(uploadsDir, name);
    if (!MEDIA_NAME.test(name) || !fs.existsSync(file)) return void res.status(404).json({ error: 'not_found' });
    const usedBy = quizzes.mediaUsage().get(`/uploads/${name}`) ?? [];
    if (usedBy.length > 0) return void res.status(409).json({ error: 'in_use', usedBy });
    fs.rmSync(file);
    res.status(204).end();
  });
  app.use('/uploads', express.static(uploadsDir, { index: false, dotfiles: 'deny', maxAge: '7d' }));

  // ---- history ----
  app.get('/api/history', admin, (_req, res) => void res.json(history.list()));
  app.get('/api/history/:id/results', admin, (req, res) => {
    const results = history.results(String(req.params.id));
    if (!results) return void res.status(404).json({ error: 'not_found' });
    res.json(results);
  });

  // ---- running games ----
  // The phone that opened /admin drives a game from here: the TV never shows a remote QR code.
  app.get('/api/rooms', admin, (_req, res) => {
    res.json(
      rooms().map(({ hostToken, ...r }) => ({ ...r, remotePath: `/host/remote#code=${r.code}&token=${encodeURIComponent(hostToken)}` })),
    );
  });

  app.delete('/api/rooms/:code', admin, (req, res) => {
    if (!endRoom?.(String(req.params.code ?? ''))) return void res.status(404).json({ error: 'room' });
    res.status(204).end();
  });

  // ---- waiting TVs: a phone launches a quiz on one and gets the remote link ----
  app.get('/api/screens', admin, (_req, res) => void res.json(screens?.list() ?? []));
  app.post('/api/screens/:label/launch', admin, async (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const r = screens ? await screens.launch(String(req.params.label ?? ''), body) : ({ ok: false, error: 'screen' } as const);
    if (!r.ok) return void res.status(404).json({ error: r.error });
    res.json({ code: r.code, remotePath: r.remotePath });
  });

  // ---- web app ----
  const indexHtml = path.join(cfg.webDir, 'index.html');
  if (fs.existsSync(indexHtml)) {
    app.use(webFiles(cfg.webDir));
    app.get(SPA_ROUTES, (_req, res) => res.sendFile(indexHtml));
  }

  // A mistyped page address shows the app's own "page not found" screen; API calls and files keep a JSON 404.
  app.use((req, res) => {
    const page = req.method === 'GET' && !req.path.startsWith('/api/') && !path.extname(req.path) && req.accepts(['json', 'html']) === 'html';
    if (page && fs.existsSync(indexHtml)) return void res.status(404).sendFile(indexHtml);
    res.status(404).json({ error: 'not_found' });
  });

  const onError: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err instanceof multer.MulterError) {
      return void res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ error: err.code.toLowerCase() });
    }
    const status = typeof err?.status === 'number' && err.status >= 400 && err.status < 500 ? err.status : 500;
    if (status === 500) console.error(err);
    res.status(status).json({ error: status === 500 ? 'internal' : (err.type ?? 'bad_request') });
  };
  app.use(onError);

  return app;
}
