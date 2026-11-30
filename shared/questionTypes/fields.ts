import { MEDIA_PLACES, MEDIA_TYPES, youtubeId, type MediaPlace, type MediaType } from '../media.ts';
import type { Media } from '../quiz.ts';

export type ValidationIssue = { path: string; message: string };
export type Raw = Record<string, unknown>;

export const LIMITS = {
  /** seconds: a clip can start up to 10 hours in */
  mediaStart: 36_000,
  title: 100,
  question: 200,
  option: 75,
  body: 500,
  contentTitle: 120,
  openAnswer: 30,
  /** one word (or a short phrase) of a word cloud */
  cloudWord: 30,
  /** the word at either end of a scale (« Pas du tout », « Fan absolu ») */
  scaleLabel: 30,
  /** the place a pin question is about (« Angoulême ») */
  pinLabel: 60,
  /** one idea of a brainstorm (a post-it) */
  idea: 60,
  /** seconds the vote round of a brainstorm lasts */
  voteTime: [10, 120],
  openAccepted: 10,
  unit: 12,
  questions: 200,
  timeLimit: [5, 240],
  readTime: [0, 30],
  url: 2048,
} as const;

/** Collects issues while reading fields of one raw object, so each type validator stays declarative. */
export function reader(raw: Raw, path: string, issues: ValidationIssue[]) {
  const at = (key: string) => (path ? `${path}.${key}` : key);
  const fail = (key: string, message: string) => {
    issues.push({ path: at(key), message });
  };

  return {
    at,
    fail,

    text(key: string, opts: { max: number; required?: boolean; def?: string }): string {
      const v = raw[key];
      if (v === undefined || v === null) {
        if (opts.required) fail(key, 'Ce texte est obligatoire.');
        return opts.def ?? '';
      }
      if (typeof v !== 'string') {
        fail(key, 'Ce champ doit être un texte.');
        return '';
      }
      const s = v.trim();
      if (opts.required && s.length === 0) fail(key, 'Ce texte est obligatoire.');
      if (s.length > opts.max) fail(key, `Texte trop long (${opts.max} caractères maximum).`);
      return s;
    },

    number(key: string, opts: { min?: number; max?: number; def?: number; integer?: boolean }): number {
      const v = raw[key];
      if (v === undefined || v === null) {
        if (opts.def === undefined) {
          fail(key, 'Ce nombre est obligatoire.');
          return 0;
        }
        return opts.def;
      }
      if (typeof v !== 'number' || !Number.isFinite(v)) {
        fail(key, 'Ce champ doit être un nombre.');
        return opts.def ?? 0;
      }
      if (opts.integer && !Number.isInteger(v)) fail(key, 'Ce nombre doit être entier.');
      if (opts.min !== undefined && v < opts.min) fail(key, `Valeur trop petite (minimum ${opts.min}).`);
      if (opts.max !== undefined && v > opts.max) fail(key, `Valeur trop grande (maximum ${opts.max}).`);
      return v;
    },

    bool(key: string, def: boolean): boolean {
      const v = raw[key];
      if (v === undefined || v === null) return def;
      if (typeof v !== 'boolean') {
        fail(key, 'Ce champ doit valoir vrai ou faux.');
        return def;
      }
      return v;
    },

    textList(key: string, opts: { min: number; max: number; maxLen: number; label: string }): string[] {
      const v = raw[key];
      if (!Array.isArray(v)) {
        fail(key, `Il faut une liste de ${opts.label}.`);
        return [];
      }
      if (v.length < opts.min || v.length > opts.max) {
        fail(key, `Il faut entre ${opts.min} et ${opts.max} ${opts.label}.`);
      }
      return v.map((item, i) => {
        if (typeof item !== 'string' || item.trim().length === 0) {
          issues.push({ path: `${at(key)}.${i}`, message: 'Ce texte est obligatoire.' });
          return '';
        }
        const s = item.trim();
        if (s.length > opts.maxLen) {
          issues.push({ path: `${at(key)}.${i}`, message: `Texte trop long (${opts.maxLen} caractères maximum).` });
        }
        return s;
      });
    },

    media(): Media {
      const v = raw.media;
      if (v === undefined || v === null) return null;
      if (typeof v !== 'object' || Array.isArray(v)) {
        fail('media', 'Média invalide.');
        return null;
      }
      const m = v as Raw;
      const type = MEDIA_TYPES.includes(m.type as MediaType) ? (m.type as MediaType) : null;
      if (!type) fail('media.type', 'Type de média inconnu (image, vidéo, son ou YouTube).');
      if (typeof m.url !== 'string' || m.url.trim().length === 0) {
        fail('media.url', "L'adresse du média est obligatoire.");
        return null;
      }
      const url = m.url.trim();
      if (url.length > LIMITS.url) fail('media.url', 'Adresse trop longue.');
      else if (type === 'youtube' && !youtubeId(url)) fail('media.url', 'Lien YouTube non reconnu.');
      // quizzes saved before placements had a size: full stays behind the slide, the rest is placed automatically
      let place: MediaPlace = m.size === 'full' ? 'full' : 'auto';
      if (m.place !== undefined) {
        if (MEDIA_PLACES.includes(m.place as MediaPlace)) place = m.place as MediaPlace;
        else fail('media.place', 'Placement inconnu (auto, haut, gauche, droite ou fond).');
      }
      let start = 0;
      if (m.start !== undefined) {
        if (typeof m.start === 'number' && Number.isInteger(m.start) && m.start >= 0 && m.start <= LIMITS.mediaStart) start = m.start;
        else fail('media.start', `Début en secondes, entre 0 et ${LIMITS.mediaStart}.`);
      }
      return { type: type ?? 'image', url, place, start };
    },
  };
}

export type Reader = ReturnType<typeof reader>;

/** Fields shared by every scored question type. */
export function readBase(r: Reader) {
  const points = r.number('points', { def: 1, integer: true, min: 0, max: 2 }) as 0 | 1 | 2;
  return {
    question: r.text('question', { max: LIMITS.question, required: true }),
    media: r.media(),
    timeLimit: r.number('timeLimit', { def: 20, integer: true, min: LIMITS.timeLimit[0], max: LIMITS.timeLimit[1] }),
    readTime: r.number('readTime', { def: 3, integer: true, min: LIMITS.readTime[0], max: LIMITS.readTime[1] }),
    points,
    keepPlace: r.bool('keepPlace', false),
  };
}

export function isRaw(v: unknown): v is Raw {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
