const fs = require('fs');
const path = require('path');

const QUIZ_DIR = path.join(__dirname, '..', 'data', 'quizzes');

if (!fs.existsSync(QUIZ_DIR)) fs.mkdirSync(QUIZ_DIR, { recursive: true });

function slugify(str) {
  return String(str)
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 40) || 'quiz';
}

function filePathFor(id) {
  return path.join(QUIZ_DIR, `${id}.json`);
}

// Valeurs par défaut / normalisation d'une question selon son type
function normalizeQuestion(q) {
  const base = {
    type: q.type || 'quiz',
    question: q.question || '',
    media: q.media || null, // { type: 'image', url: '...' }
    timeLimit: q.timeLimit || 20,
    readTime: q.readTime ?? 3,
    points: q.points ?? 1, // 0 = aucun, 1 = simple, 2 = double
    shuffleAnswers: !!q.shuffleAnswers
  };

  if (base.type === 'true_false') {
    return {
      ...base,
      options: ['Vrai', 'Faux'],
      correctAnswers: Array.isArray(q.correctAnswers) ? q.correctAnswers : [q.correctAnswer ?? 0],
      allowMultiple: false
    };
  }

  if (base.type === 'poll') {
    return {
      ...base,
      options: q.options && q.options.length >= 2 ? q.options.slice(0, 6) : ['Option A', 'Option B'],
      correctAnswers: [], // pas de bonne réponse
      allowMultiple: !!q.allowMultiple
    };
  }

  if (base.type === 'content') {
    return {
      ...base,
      body: q.body || '',
      options: [],
      correctAnswers: []
    };
  }

  // type "quiz" par défaut
  let options = q.options && q.options.length >= 2 ? q.options.slice(0, 6) : ['Réponse A', 'Réponse B'];
  let correctAnswers = Array.isArray(q.correctAnswers)
    ? q.correctAnswers
    : (typeof q.correctAnswer === 'number' ? [q.correctAnswer] : [0]);

  return {
    ...base,
    options,
    correctAnswers,
    allowMultiple: !!q.allowMultiple || correctAnswers.length > 1
  };
}

function normalizeQuiz(quiz) {
  return {
    id: quiz.id,
    title: quiz.title || 'Quiz sans titre',
    shuffleQuestions: !!quiz.shuffleQuestions,
    theme: typeof quiz.theme === 'string' && quiz.theme ? quiz.theme : 'classic',
    questions: (quiz.questions || []).map(normalizeQuestion)
  };
}

function listQuizzes() {
  const files = fs.readdirSync(QUIZ_DIR).filter(f => f.endsWith('.json'));
  return files.map(f => {
    try {
      const data = JSON.parse(fs.readFileSync(path.join(QUIZ_DIR, f), 'utf-8'));
      return normalizeQuiz(data);
    } catch (e) {
      return null;
    }
  }).filter(Boolean);
}

function getQuiz(id) {
  const p = filePathFor(id);
  if (!fs.existsSync(p)) return null;
  return normalizeQuiz(JSON.parse(fs.readFileSync(p, 'utf-8')));
}

function saveQuiz(quiz) {
  let id = quiz.id;
  if (!id) {
    id = slugify(quiz.title);
    let candidate = id;
    let i = 2;
    while (fs.existsSync(filePathFor(candidate))) {
      candidate = `${id}-${i}`;
      i += 1;
    }
    id = candidate;
  }
  const normalized = normalizeQuiz({ ...quiz, id });
  fs.writeFileSync(filePathFor(id), JSON.stringify(normalized, null, 2), 'utf-8');
  return normalized;
}

function deleteQuiz(id) {
  const p = filePathFor(id);
  if (fs.existsSync(p)) fs.unlinkSync(p);
}

module.exports = { listQuizzes, getQuiz, saveQuiz, deleteQuiz, normalizeQuiz };
