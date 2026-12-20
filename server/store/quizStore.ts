import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Question, QuestionType, Quiz } from '../../shared/quiz.ts';
import type { ThemeId } from '../../shared/themes.ts';
import { validateQuiz, type ValidationIssue } from '../../shared/validation.ts';
import { readJson, writeJsonAtomic } from './atomic.ts';

const ID_RE = /^[a-z0-9-]{1,60}$/;
const SLUG_MAX = 50;

/** Ids become file names: this pattern is what keeps them inside the quizzes directory. */
export const isValidId = (id: string): boolean => ID_RE.test(id);

export function slugify(title: string): string {
  const slug = title
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, SLUG_MAX)
    .replace(/^-+|-+$/g, '');
  return slug || 'quiz';
}

/** Changes whenever the stored quiz changes: lets an editor tell that someone else saved since it loaded. */
export const quizVersion = (quiz: Quiz): string => `"${createHash('sha256').update(JSON.stringify(quiz)).digest('base64url').slice(0, 22)}"`;

/** `first`: the first slide, drawn as the quiz's thumbnail in the list. */
export type QuizSummary = { id: string; title: string; theme: ThemeId; dark: boolean; questionCount: number; types: QuestionType[]; updatedAt: number; first: Question | null };
type SaveResult = { ok: true; quiz: Quiz } | { ok: false; issues: ValidationIssue[] };

export function createQuizStore(dataDir: string, warn: (message: string) => void = console.warn) {
  const dir = path.join(dataDir, 'quizzes');
  // a broken file is reported once per run, not on every listing
  const reported = new Set<string>();
  fs.mkdirSync(dir, { recursive: true });
  const fileOf = (id: string) => path.join(dir, `${id}.json`);

  function get(id: string): Quiz | null {
    if (!isValidId(id)) return null;
    const r = validateQuiz(readJson(fileOf(id)));
    return r.ok ? { id, ...r.quiz } : null;
  }

  function list(): QuizSummary[] {
    const ids = fs
      .readdirSync(dir)
      .filter((f) => f.endsWith('.json'))
      .map((f) => f.slice(0, -'.json'.length))
      .filter(isValidId)
      .sort();
    const out: QuizSummary[] = [];
    for (const id of ids) {
      const q = get(id);
      if (!q) {
        if (!reported.has(id)) {
          reported.add(id);
          warn(`quiz file ${fileOf(id)} is unreadable or invalid: skipped`);
        }
        continue;
      }
      out.push({
        id,
        title: q.title,
        theme: q.theme,
        dark: q.dark,
        questionCount: q.questions.length,
        types: [...new Set(q.questions.map((x) => x.type))],
        updatedAt: fs.statSync(fileOf(id)).mtimeMs,
        first: q.questions[0] ?? null,
      });
    }
    return out;
  }

  function create(raw: unknown): SaveResult {
    const r = validateQuiz(raw);
    if (!r.ok) return r;
    const base = slugify(r.quiz.title);
    let id = base;
    for (let i = 2; fs.existsSync(fileOf(id)); i++) id = `${base}-${i}`;
    writeJsonAtomic(fileOf(id), r.quiz);
    return { ok: true, quiz: { id, ...r.quiz } };
  }

  function update(id: string, raw: unknown): SaveResult | null {
    if (!isValidId(id) || !fs.existsSync(fileOf(id))) return null;
    const r = validateQuiz(raw);
    if (!r.ok) return r;
    writeJsonAtomic(fileOf(id), r.quiz);
    return { ok: true, quiz: { id, ...r.quiz } };
  }

  function remove(id: string): boolean {
    if (!isValidId(id) || !fs.existsSync(fileOf(id))) return false;
    fs.rmSync(fileOf(id));
    return true;
  }

  /** Titles of the quizzes that show each image, by URL. */
  function mediaUsage(): Map<string, string[]> {
    const usage = new Map<string, string[]>();
    for (const { id } of list()) {
      const q = get(id);
      if (!q) continue;
      for (const url of new Set(q.questions.flatMap((x) => [...(x.media ? [x.media.url] : []), ...(x.type === 'pin' && x.board.kind === 'image' ? [x.board.url] : [])]))) usage.set(url, [...(usage.get(url) ?? []), q.title]);
    }
    return usage;
  }

  return { list, get, create, update, remove, mediaUsage };
}

export type QuizStore = ReturnType<typeof createQuizStore>;
