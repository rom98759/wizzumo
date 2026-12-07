import { io, type Socket } from 'socket.io-client';
import type { AckResult, HostView, Phase, PlayerView, PublicQuestion } from '../../shared/protocol.ts';
import type { Answer } from '../../shared/quiz.ts';

/** `timeoutMs`: a real quiz plays in real time (reading and answer times), far longer than the built-in one. */
export type SimParams = { url: string; quizId: string; players: number; mode: 'solo' | 'teams'; answerDelayMs: [number, number]; timeoutMs?: number };
export type SimResult = {
  phasesSeen: Phase[];
  finalPhase: Phase;
  ackLatencyMs: { p50: number; p95: number; max: number };
  errors: string[];
};

/** Every question type, no reading time: a full game runs in a couple of seconds. */
export const SIM_QUIZ = {
  title: 'Simulation',
  questions: [
    { type: 'quiz', question: 'Capitale ?', options: ['Paris', 'Lyon', 'Nice', 'Brest'], correct: [0], readTime: 0, timeLimit: 5 },
    { type: 'true_false', question: 'Vrai ?', correct: 0, readTime: 0, timeLimit: 5 },
    { type: 'poll', question: 'Préféré ?', options: ['A', 'B', 'C'], readTime: 0, timeLimit: 5 },
    { type: 'content', title: 'Pause', body: 'Respirez' },
    { type: 'slider', question: 'Combien ?', min: 0, max: 100, step: 1, correct: 42, margin: 5, readTime: 0, timeLimit: 5 },
    { type: 'open', question: 'Couleur du ciel ?', accepted: ['bleu'], readTime: 0, timeLimit: 5 },
    { type: 'order', question: 'Ordre ?', items: ['un', 'deux', 'trois'], readTime: 0, timeLimit: 5 },
  ],
};

const GAME_TIMEOUT_MS = 120_000;
const CONNECT_BATCH = 25;

const pick = (n: number) => Math.floor(Math.random() * n);

/** A random answer of valid shape: the simulation measures load, not accuracy. */
export function randomAnswer(q: PublicQuestion): Answer {
  switch (q.type) {
    case 'quiz':
    case 'poll':
      return { choices: [pick(q.options.length)] };
    case 'true_false':
      return { choices: [pick(2)] };
    case 'slider': {
      const steps = Math.floor((q.max - q.min) / q.step);
      return { value: q.min + pick(steps + 1) * q.step };
    }
    case 'open':
      return { text: ['bleu', 'Bleu !', 'vert', 'je sais pas'][pick(4)]! };
    case 'order':
      return { order: q.items.map((_, i) => i).sort(() => Math.random() - 0.5) };
    case 'word_cloud':
      return { words: [['Voix', 'voix', 'Diva', 'Québec', 'Titanic'][pick(5)]!] };
    case 'scale':
      return { value: (q.scale === '1-5' ? 1 : 0) + pick(q.scale === '1-5' ? 5 : 11) };
    case 'pin':
      return { x: Math.random(), y: Math.random() };
    case 'brainstorm':
      return q.stage === 'ideas' ? { ideas: [['Vélo', 'Dîner', 'Voyage', 'Enceinte', 'Tablier', 'Photos'][pick(6)]!] } : { votes: q.ideas.length > 0 ? [q.ideas[pick(q.ideas.length)]!.id] : [] };
  }
}

function connect(url: string): Promise<Socket> {
  const s = io(url, { transports: ['websocket'], forceNew: true, reconnection: false });
  s.on('ping', (ack: (pong: true) => void) => ack(true));
  return new Promise((resolve, reject) => {
    s.once('connect', () => resolve(s));
    s.once('connect_error', reject);
  });
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  return sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)]!;
}

export async function runSimulation(p: SimParams): Promise<SimResult> {
  const errors: string[] = [];
  const latencies: number[] = [];
  const phasesSeen = new Set<Phase>();
  const sockets: Socket[] = [];
  const timers = new Set<NodeJS.Timeout>();

  try {
    const host = await connect(p.url);
    sockets.push(host);
    const created = (await host.timeout(5000).emitWithAck('host:create', { quizId: p.quizId, origin: p.url })) as AckResult<{ code: string }>;
    if (!created.ok) throw new Error(`host:create ${created.error}`);
    if (p.mode === 'teams') host.emit('host:settings', { mode: 'teams' });

    let lastHost: HostView | null = null;
    const done = new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error(`game did not finish (last phase ${lastHost?.phase})`)), p.timeoutMs ?? GAME_TIMEOUT_MS);
      host.on('view', (v: HostView) => {
        lastHost = v;
        phasesSeen.add(v.phase);
        if (v.phase === 'podium') {
          clearTimeout(timeout);
          resolve();
        } else if (v.phase === 'reveal' || v.phase === 'leaderboard' || v.phase === 'content') {
          host.emit('host:next', { expected: v.phase });
        }
      });
      host.on('closed', ({ reason }: { reason: string }) => reject(new Error(`host closed: ${reason}`)));
    });

    const bot = async (i: number) => {
      const s = await connect(p.url);
      sockets.push(s);
      const answered = new Set<string>();
      s.on('view', (v: PlayerView) => {
        if (v.phase !== 'answering' || v.answered) return;
        const index = v.progress.index;
        // a brainstorm is answered twice: its ideas, then its vote
        const round = `${index}:${v.question.type === 'brainstorm' ? v.question.stage : ''}`;
        if (answered.has(round)) return;
        answered.add(round);
        const [lo, hi] = p.answerDelayMs;
        const t = setTimeout(async () => {
          timers.delete(t);
          const start = performance.now();
          try {
            const r = (await s.timeout(5000).emitWithAck('player:answer', { questionIndex: index, answer: randomAnswer(v.question) })) as AckResult<object>;
            latencies.push(performance.now() - start);
            // 'phase' is legitimate: the timer may expire while the answer is in flight
            if (!r.ok && r.error !== 'phase') errors.push(`bot ${i} q${index}: ${r.error}`);
          } catch (err) {
            errors.push(`bot ${i} q${index}: ${(err as Error).message}`);
          }
        }, lo + Math.random() * (hi - lo));
        timers.add(t);
      });
      s.on('closed', ({ reason }: { reason: string }) => {
        if (reason !== 'hostLeft') errors.push(`bot ${i} closed: ${reason}`);
      });
      const joined = (await s.timeout(5000).emitWithAck('player:join', {
        code: created.code,
        name: `Bot ${i}`,
        avatar: '🤖',
        color: '#7c3aed',
      })) as AckResult<object>;
      if (!joined.ok) errors.push(`bot ${i} join: ${joined.error}`);
    };

    for (let i = 0; i < p.players; i += CONNECT_BATCH) {
      await Promise.all(Array.from({ length: Math.min(CONNECT_BATCH, p.players - i) }, (_, k) => bot(i + k)));
    }
    host.emit('host:next', { expected: 'lobby' });
    await done;

    const sorted = latencies.toSorted((a, b) => a - b);
    return {
      phasesSeen: [...phasesSeen],
      finalPhase: (lastHost as HostView | null)?.phase ?? 'lobby',
      ackLatencyMs: { p50: percentile(sorted, 50), p95: percentile(sorted, 95), max: sorted.at(-1) ?? 0 },
      errors,
    };
  } finally {
    for (const t of timers) clearTimeout(t);
    for (const s of sockets) s.disconnect();
  }
}
