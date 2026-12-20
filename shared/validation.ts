import type { Question, Quiz } from './quiz.ts';
import { DEFAULT_THEME, normalizeThemeId } from './themes.ts';
import { LIMITS, isRaw, reader, type ValidationIssue } from './questionTypes/fields.ts';
import { VALIDATORS, isQuestionType } from './questionTypes/index.ts';

export { LIMITS, type ValidationIssue };

export type QuizInput = Omit<Quiz, 'id'>;

export function validateQuiz(raw: unknown): { ok: true; quiz: QuizInput } | { ok: false; issues: ValidationIssue[] } {
  const issues: ValidationIssue[] = [];
  if (!isRaw(raw)) {
    return { ok: false, issues: [{ path: '', message: 'Le quiz doit être un objet JSON.' }] };
  }
  const r = reader(raw, '', issues);
  const title = r.text('title', { max: LIMITS.title, required: true });

  let theme = DEFAULT_THEME;
  if (raw.theme !== undefined && raw.theme !== null) {
    const id = normalizeThemeId(raw.theme);
    if (id) theme = id;
    else r.fail('theme', 'Thème inconnu.');
  }

  if (raw.dark !== undefined && raw.dark !== null && typeof raw.dark !== 'boolean') r.fail('dark', 'Clair ou sombre : true ou false.');
  const dark = raw.dark === true;

  const questions: Question[] = [];
  if (!Array.isArray(raw.questions) || raw.questions.length === 0) {
    r.fail('questions', 'Le quiz doit contenir au moins une question.');
  } else if (raw.questions.length > LIMITS.questions) {
    r.fail('questions', `Trop de questions (${LIMITS.questions} maximum).`);
  } else {
    raw.questions.forEach((q: unknown, i: number) => {
      const path = `questions.${i}`;
      if (!isRaw(q)) {
        issues.push({ path, message: 'Question invalide.' });
        return;
      }
      if (!isQuestionType(q.type)) {
        issues.push({ path: `${path}.type`, message: 'Type de question inconnu.' });
        return;
      }
      const res = VALIDATORS[q.type](q, path);
      issues.push(...res.issues);
      questions.push(res.value);
    });
  }

  if (issues.length > 0) return { ok: false, issues };
  return { ok: true, quiz: { title, theme, dark, questions } };
}
