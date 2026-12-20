// End-to-end check: real server, the real TV page and a real phone page in headless Chrome,
// 3 Socket.IO bots, a phone-remote client driving a whole game of the demo quiz.
// Usage: npm run e2e -- [--out dir] [--theme id] [--dark] [--until key]
//   --out    screenshots folder (default e2e-shots/)
//   --theme  play the demo quiz with this theme
//   --dark   in the theme's dark palette
//   --until  stop after this screen, e.g. 1-reveal (default: the podium)
import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { io, type Socket } from 'socket.io-client';
import { loadConfig } from '../server/config.ts';
import { THEME_IDS, isThemeId } from '../shared/themes.ts';
import { createServer } from '../server/createServer.ts';
import { seedExamples } from '../server/store/seed.ts';
import type { HostView, PlayerView } from '../shared/protocol.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const OUT = path.resolve(arg('out') ?? path.join(ROOT, 'e2e-shots'));
const THEME = arg('theme');
const DARK = process.argv.includes('--dark');
// an unknown theme makes every quiz invalid, so the TV would just find none
if (THEME !== undefined && !isThemeId(THEME)) {
  console.error(`thème inconnu : ${THEME} (${THEME_IDS.join(', ')})`);
  process.exit(2);
}
const UNTIL = arg('until');
const CHROME = process.env.CHROME || 'google-chrome';
const QUIZ_TITLE = 'Démo';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Everything this run leaves on disk or running (Chrome profiles, the game data folder) is listed here,
// so that an exit, Ctrl-C or a timeout removes it too, not only the happy path.
const litter = { dirs: new Set<string>(), procs: new Set<ChildProcess>() };
/** Chrome runs in its own process group: killing the group also stops its renderer and GPU helpers. */
function killChrome(p: ChildProcess) {
  try {
    if (p.pid !== undefined) process.kill(-p.pid, 'SIGKILL');
  } catch {
    p.kill('SIGKILL');
  }
}
function cleanUp() {
  for (const p of litter.procs) killChrome(p);
  litter.procs.clear();
  // Chrome keeps writing to its profile for a moment after the kill: retry instead of giving up.
  const pause = new Int32Array(new SharedArrayBuffer(4));
  for (const d of litter.dirs) {
    for (let attempt = 0; attempt < 25 && fs.existsSync(d); attempt++) {
      try {
        fs.rmSync(d, { recursive: true, force: true });
      } catch {
        // still busy: try again below
      }
      if (fs.existsSync(d)) Atomics.wait(pause, 0, 0, 200);
    }
  }
  litter.dirs.clear();
}
process.on('exit', cleanUp);
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) process.on(sig, () => process.exit(130));

export type Tab = {
  size(w: number, h: number): Promise<void>;
  go(url: string): Promise<void>;
  eval<T = unknown>(expr: string): Promise<T>;
  /** Like eval, but as if a person had just touched the page (lets media play with sound). */
  touch<T = unknown>(expr: string): Promise<T>;
  shot(name: string): Promise<void>;
  close(): Promise<void>;
};

/** Minimal DevTools Protocol driver over Node's built-in WebSocket: one page per Chrome process. */
export async function chrome(port: number): Promise<Tab> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kl-chrome-'));
  litter.dirs.add(dir);
  const proc: ChildProcess = spawn(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, 'about:blank'], { stdio: 'ignore', detached: true });
  litter.procs.add(proc);
  type Target = { type: string; webSocketDebuggerUrl: string };
  let page: Target | undefined;
  for (let i = 0; i < 100 && !page; i++) {
    try {
      const list = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()) as Target[];
      page = list.find((t) => t.type === 'page');
    } catch {
      await sleep(100);
    }
  }
  if (!page) throw new Error(`Chrome injoignable (${CHROME}) ; définir CHROME=chemin`);
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  let id = 0;
  const pending = new Map<number, (m: { result?: Record<string, unknown> }) => void>();
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(String(e.data));
    pending.get(m.id)?.(m);
    pending.delete(m.id);
  });
  const send = (method: string, params: object = {}) =>
    new Promise<{ result?: Record<string, unknown> }>((r) => {
      pending.set(++id, r);
      ws.send(JSON.stringify({ id, method, params }));
    });
  return {
    size: async (width, height) => void (await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 })),
    go: async (url) => {
      await send('Page.navigate', { url });
      await sleep(1200);
    },
    eval: async (expression) => {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      return (r.result?.result as { value?: never } | undefined)?.value as never;
    },
    touch: async (expression) => {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
      return (r.result?.result as { value?: never } | undefined)?.value as never;
    },
    shot: async (name) => {
      const r = await send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(OUT, `${name}.png`), Buffer.from(String(r.result?.data), 'base64'));
    },
    close: async () => {
      ws.close();
      // the profile can only be removed once Chrome has stopped writing to it
      const exited = new Promise((r) => proc.once('exit', r));
      killChrome(proc);
      await exited;
      litter.procs.delete(proc);
      fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
      litter.dirs.delete(dir);
    },
  };
}

export function client(url: string): Socket {
  const s = io(url, { transports: ['websocket'] });
  s.on('ping', (ack: (pong: true) => void) => ack(true));
  return s;
}

/** Bots answer plausibly, sometimes wrong, so reveals have something to show. */
export function botAnswer(v: Extract<PlayerView, { phase: 'answering' }>, n: number) {
  const q = v.question;
  const pick = (count: number) => (n === 0 ? 0 : Math.floor(Math.random() * count));
  switch (q.type) {
    case 'quiz':
    case 'poll':
      return { choices: [pick(q.options.length)] };
    case 'true_false':
      return { choices: [pick(2)] };
    case 'slider':
      return { value: Math.round(q.min + (q.max - q.min) * (0.3 + 0.4 * Math.random())) };
    case 'open':
      return { text: ['Mercure', 'Vénus', 'mercure'][n % 3] };
    case 'order':
      return { order: q.items.map((_, i) => i).sort(() => Math.random() - 0.5) };
    case 'word_cloud':
      return { words: [['Plage', 'Montagne', 'Sieste'], ['plage', 'Apéro'], ['Soleil']][n % 3]! };
    case 'scale':
      return { value: q.scale === '1-5' ? [4, 5, 3, 4, 2][n % 5]! : [9, 10, 7, 6, 8][n % 5]! };
    case 'pin':
      return { x: [0.36, 0.42, 0.3, 0.55][n % 4]!, y: [0.58, 0.5, 0.66, 0.3][n % 4]! };
    case 'brainstorm': {
      if (q.stage === 'ideas') return { ideas: [['Rando', 'Karting'], ['karting', 'Barbecue'], ['Escape game']][n % 3]! };
      const picks = q.ideas.filter((_, i) => (i + n) % 2 === 0).slice(0, q.votes).map((i) => i.id);
      return picks.length > 0 ? { votes: picks } : q.ideas[0] ? { votes: [q.ideas[0].id] } : null;
    }
    default:
      return null;
  }
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kl-e2e-'));
  litter.dirs.add(dataDir);
  seedExamples(dataDir, path.join(ROOT, 'examples'));
  if (THEME || DARK) {
    const dir = path.join(dataDir, 'quizzes');
    for (const f of fs.readdirSync(dir)) {
      const quiz = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
      fs.writeFileSync(path.join(dir, f), JSON.stringify({ ...quiz, theme: THEME ?? quiz.theme, dark: DARK }));
    }
  }
  const srv = await createServer({ ...loadConfig({}), port: 0, dataDir, publicUrl: null });
  const base = srv.url;
  const tabs: Tab[] = [];
  const sockets: Socket[] = [];
  const fail = (msg: string) => {
    throw new Error(msg);
  };

  try {
    const tv = await chrome(9400 + Math.floor(Math.random() * 400));
    tabs.push(tv);
    await tv.size(1280, 720);
    await tv.go(`${base}/host`);
    const launched = await tv.eval<boolean>(
      `(() => { const card = [...document.querySelectorAll('li, article')].find((x) => x.textContent.includes(${JSON.stringify(QUIZ_TITLE)}) && x.querySelector('button')); card?.querySelector('button')?.click(); return !!card; })()`,
    );
    if (!launched) fail(`quiz de démo introuvable sur /host ; la page montre : ${(await tv.eval<string>('document.body.innerText')).slice(0, 300)}`);
    await sleep(400);
    await tv.shot('tv-launch-dialog');
    // the launch dialog: keep the default options
    await tv.eval(`document.querySelector('dialog[open] button[type=submit]')?.click()`);
    await sleep(1200);
    const host = JSON.parse((await tv.eval<string | null>("sessionStorage.getItem('kl:host')")) ?? 'null') as { code: string; hostToken: string } | null;
    if (!host) fail('la TV n’a pas créé de partie');
    console.log(`partie ${host!.code}`);

    const phone = await chrome(9800 + Math.floor(Math.random() * 100));
    tabs.push(phone);
    await phone.size(390, 844);
    await phone.go(`${base}/?code=${host!.code}`);
    await phone.shot('phone-join');
    await phone.eval(`(() => {
      const input = document.querySelector('input[autocomplete=nickname]');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'Mamie Jo');
      input.dispatchEvent(new Event('input', { bubbles: true }));
      document.querySelector('form button[type=submit]').click();
    })()`);
    await sleep(800);

    for (const [n, [name, avatar]] of [['Léa', '🐱'], ['Kevin', '~BFFPPe_Qk'], ['Tom', '🐶']].entries()) {
      const s = client(base);
      sockets.push(s);
      await new Promise<void>((r) => s.once('connect', () => r()));
      const r = await s.emitWithAck('player:join', { code: host!.code, name, avatar, color: '#d9472b' });
      if (!r.ok) fail(`le bot ${name} n’a pas pu rejoindre : ${r.error}`);
      const done = new Set<string>();
      s.on('view', (v: PlayerView) => {
        if (v.phase !== 'answering' || v.answered) return;
        // a brainstorm is answered twice: its ideas, then its vote
        const round = `${v.progress.index}${v.question.type === 'brainstorm' ? v.question.stage : ''}`;
        if (done.has(round)) return;
        done.add(round);
        const answer = botAnswer(v, n);
        if (answer) setTimeout(() => s.emit('player:answer', { questionIndex: v.progress.index, answer }, () => {}), 200 + n * 200);
      });
    }

    const remote = client(base);
    sockets.push(remote);
    let view: HostView | null = null;
    remote.on('view', (v: HostView) => (view = v));
    await new Promise<void>((r) => remote.once('connect', () => r()));
    const att = await remote.emitWithAck('host:attach', { code: host!.code, hostToken: host!.hostToken, role: 'remote' });
    if (!att.ok) fail('la télécommande n’a pas pu se rattacher');
    await sleep(500);
    await tv.shot('tv-lobby');
    await phone.shot('phone-lobby');

    const seen = new Set<string>();
    // each slide waits for its captures (~8 s): once the length of the quiz is known, the budget follows it
    let deadline = Date.now() + 180_000;
    let sized = false;
    while (Date.now() < deadline) {
      await sleep(250);
      const v = view as HostView | null;
      if (!v) continue;
      if (!sized && 'progress' in v) {
        sized = true;
        deadline = Date.now() + v.progress.total * 12_000;
      }
      const key = `${'progress' in v ? v.progress.index : 'x'}-${v.phase}${v.phase === 'answering' && v.question.type === 'brainstorm' ? v.question.stage : ''}`;
      if (v.phase === 'lobby') {
        if (v.players.length >= 4) remote.emit('host:next', { expected: 'lobby' });
        continue;
      }
      if (v.phase === 'reading') continue;
      // once, early in the first question asked: the pause must leave the question readable
      if (v.phase === 'answering' && !seen.has('paused')) {
        seen.add('paused');
        remote.emit('host:pause');
        await sleep(600);
        await tv.shot(`${THEME ? `${THEME}-` : ''}tv-paused`);
        remote.emit('host:resume');
        continue;
      }
      if (v.phase === 'answering' && v.answered < 3) continue;
      if (seen.has(key)) continue;
      seen.add(key);
      await sleep(v.phase === 'podium' ? 3500 : 1500);
      const prefix = THEME ? `${THEME}-` : '';
      await tv.shot(`${prefix}tv-${key}`);
      await phone.shot(`${prefix}phone-${key}`);
      if (v.phase === 'podium' || key === UNTIL) break;
      remote.emit('host:next', { expected: v.phase });
      // after the ideas the vote opens: wait for it to be on screen before the next capture
      if (v.phase === 'answering') await sleep(600);
    }
    const last = view as HostView | null;
    if (UNTIL) {
      console.log(`OK : arrêt demandé après ${UNTIL}, captures dans ${OUT}`);
      return;
    }
    if (last?.phase !== 'podium') fail(`la partie n’a pas atteint le podium (phase : ${last?.phase})`);
    const history = JSON.parse(fs.readFileSync(path.join(dataDir, 'history.json'), 'utf8')) as unknown[];
    if (history.length !== 1) fail('l’historique n’a pas été écrit');
    // end-of-game results: the grid, then the hardest question with everybody's answers
    remote.emit('host:results', { show: 'grid' });
    await sleep(1200);
    if (!(await tv.eval<string>('document.body.innerText')).includes('Les résultats')) fail('la grille des résultats ne s’affiche pas');
    const end = THEME ? `${THEME}-` : '';
    await tv.shot(`${end}tv-results-grid`);
    remote.emit('host:results', { show: 2 });
    await sleep(1200);
    await tv.shot(`${end}tv-results-question`);
    await phone.shot(`${end}phone-results`);
    console.log(`OK : podium atteint, ${seen.size} écrans capturés dans ${OUT}`);
  } finally {
    sockets.forEach((s) => s.close());
    await Promise.all(tabs.map((t) => t.close()));
    await srv.close();
    fs.rmSync(dataDir, { recursive: true, force: true });
    litter.dirs.delete(dataDir);
  }
}

// importable for one-off checks without running the whole game
if (import.meta.main) main().then(
  () => process.exit(0),
  (e: unknown) => {
    console.error(`ÉCHEC : ${e instanceof Error ? e.message : String(e)}`);
    process.exit(1);
  },
);
