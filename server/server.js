const path = require('path');
const os = require('os');
const fs = require('fs');
const express = require('express');
const http = require('http');
const multer = require('multer');
const QRCode = require('qrcode');
const { Server } = require('socket.io');

const quizStore = require('./quizStore');
const historyStore = require('./historyStore');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;
const UPLOADS_DIR = path.join(__dirname, '..', 'public', 'uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

// ---- Utilitaires ----
function getLocalIp() {
  const ifaces = os.networkInterfaces();
  for (const name of Object.keys(ifaces)) {
    for (const iface of ifaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) return iface.address;
    }
  }
  return 'localhost';
}

function shuffleArray(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function sameSet(a, b) {
  if (a.length !== b.length) return false;
  const sa = [...a].sort().join(',');
  const sb = [...b].sort().join(',');
  return sa === sb;
}

// ---- Etat en mémoire ----
// rooms[code] = {
//   quiz, orderedQuestions, hostSocketId,
//   players: { socketId: { name, avatar, score, streak, prevRank } },
//   currentQuestionIndex, state: 'lobby'|'reading'|'question'|'reveal'|'content'|'ended',
//   answers: { socketId: { selected: [idx], answeredAt } },
//   currentDisplayed: { options, correctAnswers, type, points },
//   questionStartedAt, timer
// }
const rooms = {};

function generateRoomCode() {
  let code;
  do {
    code = String(Math.floor(1000 + Math.random() * 9000));
  } while (rooms[code]);
  return code;
}

function publicPlayerList(room) {
  return Object.entries(room.players).map(([id, p]) => ({
    id, name: p.name, avatar: p.avatar, score: p.score
  }));
}

function clearRoomTimer(room) {
  if (room.timer) {
    clearTimeout(room.timer);
    room.timer = null;
  }
}

function currentQuestion(room) {
  return room.orderedQuestions[room.currentQuestionIndex];
}

// Présente la question courante (gère les 4 types)
function presentQuestion(code) {
  const room = rooms[code];
  if (!room) return;
  const q = currentQuestion(room);

  if (!q) {
    endGame(code);
    return;
  }

  room.answers = {};
  const totalCount = room.orderedQuestions.length;

  if (q.type === 'content') {
    room.state = 'content';
    io.to(code).emit('game:content', {
      index: room.currentQuestionIndex,
      total: totalCount,
      question: q.question,
      body: q.body,
      media: q.media
    });
    return;
  }

  room.state = 'reading';
  io.to(code).emit('game:questionPreview', {
    index: room.currentQuestionIndex,
    total: totalCount,
    type: q.type,
    question: q.question,
    media: q.media,
    readTime: q.readTime
  });

  clearRoomTimer(room);
  room.timer = setTimeout(() => openAnswers(code), (q.readTime || 0) * 1000);
}

function openAnswers(code) {
  const room = rooms[code];
  if (!room) return;
  const q = currentQuestion(room);
  if (!q) return;

  let options = q.options;
  let correctAnswers = q.correctAnswers;

  if (q.shuffleAnswers) {
    const indexed = options.map((opt, i) => ({ opt, i }));
    const shuffled = shuffleArray(indexed);
    options = shuffled.map(x => x.opt);
    correctAnswers = correctAnswers.map(origIdx => shuffled.findIndex(x => x.i === origIdx));
  }

  room.state = 'question';
  room.questionStartedAt = Date.now();
  room.currentDisplayed = {
    type: q.type,
    options,
    correctAnswers,
    points: q.points,
    allowMultiple: q.allowMultiple
  };

  io.to(code).emit('game:answersOpen', {
    type: q.type,
    options,
    timeLimit: q.timeLimit,
    allowMultiple: q.allowMultiple
  });

  clearRoomTimer(room);
  room.timer = setTimeout(() => revealAnswer(code), q.timeLimit * 1000);
}

function computeLeaderboard(room) {
  const sorted = Object.entries(room.players)
    .map(([id, p]) => ({ id, name: p.name, avatar: p.avatar, score: p.score, streak: p.streak || 0 }))
    .sort((a, b) => b.score - a.score);

  return sorted.map((p, i) => {
    const newRank = i + 1;
    const prevRank = room.players[p.id].prevRank;
    const rankDelta = prevRank ? prevRank - newRank : 0;
    room.players[p.id].prevRank = newRank;
    return { ...p, rank: newRank, rankDelta };
  });
}

function revealAnswer(code) {
  const room = rooms[code];
  if (!room) return;
  clearRoomTimer(room);
  room.state = 'reveal';

  const disp = room.currentDisplayed;

  // --- Sondage : pas de score, juste une répartition ---
  if (disp.type === 'poll') {
    const counts = disp.options.map(() => 0);
    Object.values(room.answers).forEach(ans => {
      (ans.selected || []).forEach(idx => { if (counts[idx] !== undefined) counts[idx] += 1; });
    });
    io.to(code).emit('game:pollResults', {
      options: disp.options,
      counts,
      leaderboard: computeLeaderboard(room)
    });
    return;
  }

  // --- Quiz / Vrai-Faux : scoring ---
  const perPlayerResult = {};
  Object.entries(room.players).forEach(([socketId]) => {
    const ans = room.answers[socketId];
    const selected = ans ? ans.selected : [];
    const isCorrect = ans && sameSet(selected, disp.correctAnswers);
    const player = room.players[socketId];

    let points = 0;
    if (isCorrect) {
      const elapsed = (ans.answeredAt - room.questionStartedAt) / 1000;
      const q = currentQuestion(room);
      const speedRatio = Math.max(0, (q.timeLimit - elapsed) / q.timeLimit);
      const basePoints = Math.round(500 + 500 * speedRatio);
      const multiplier = disp.points === 0 ? 0 : (disp.points === 2 ? 2 : 1);
      points = basePoints * multiplier;
      player.score += points;
      player.streak = (player.streak || 0) + 1;
    } else {
      player.streak = 0;
    }

    perPlayerResult[socketId] = {
      selected, isCorrect: !!isCorrect, points, streak: player.streak
    };
  });

  const leaderboard = computeLeaderboard(room).map(entry => ({
    ...entry,
    ...perPlayerResult[entry.id]
  }));

  let scoreGap = null;
  if (leaderboard.length >= 2) {
    scoreGap = leaderboard[0].score - leaderboard[1].score;
  }

  io.to(code).emit('game:reveal', {
    correctAnswers: disp.correctAnswers,
    options: disp.options,
    leaderboard,
    scoreGap
  });
}

function endGame(code) {
  const room = rooms[code];
  if (!room) return;
  clearRoomTimer(room);
  room.state = 'ended';

  const leaderboard = computeLeaderboard(room);
  io.to(code).emit('game:end', { leaderboard });

  historyStore.addEntry({
    quizTitle: room.quiz.title,
    quizId: room.quiz.id,
    leaderboard: leaderboard.map(p => ({ name: p.name, avatar: p.avatar, score: p.score }))
  });
}

function maybeAutoReveal(code) {
  const room = rooms[code];
  if (!room || room.state !== 'question') return;
  const totalPlayers = Object.keys(room.players).length;
  const totalAnswers = Object.keys(room.answers).length;
  if (totalPlayers > 0 && totalAnswers >= totalPlayers) {
    revealAnswer(code);
  }
}

// ---- API Admin (gestion des quiz) ----
app.get('/api/quizzes', (req, res) => {
  const quizzes = quizStore.listQuizzes();
  res.json(quizzes.map(q => ({ id: q.id, title: q.title, questionCount: q.questions.length })));
});

app.get('/api/quizzes/:id', (req, res) => {
  const quiz = quizStore.getQuiz(req.params.id);
  if (!quiz) return res.status(404).json({ error: 'Quiz introuvable' });
  res.json(quiz);
});

app.post('/api/quizzes', (req, res) => {
  const saved = quizStore.saveQuiz({ ...req.body, id: undefined });
  res.json(saved);
});

app.put('/api/quizzes/:id', (req, res) => {
  const saved = quizStore.saveQuiz({ ...req.body, id: req.params.id });
  res.json(saved);
});

app.delete('/api/quizzes/:id', (req, res) => {
  quizStore.deleteQuiz(req.params.id);
  res.json({ ok: true });
});

app.get('/api/history', (req, res) => {
  res.json(historyStore.list());
});

// ---- API Admin (bibliothèque de médias) ----
const mediaUpload = multer({
  storage: multer.diskStorage({
    destination: UPLOADS_DIR,
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`);
    }
  }),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (req, file, cb) => cb(null, /^image\//.test(file.mimetype))
});

app.post('/api/media/upload', (req, res) => {
  mediaUpload.single('image')(req, res, (err) => {
    if (err) return res.status(400).json({ error: "Échec de l'upload." });
    if (!req.file) return res.status(400).json({ error: 'Fichier image invalide.' });
    res.json({ url: `/uploads/${req.file.filename}` });
  });
});

app.get('/api/media', (req, res) => {
  const files = fs.readdirSync(UPLOADS_DIR)
    .filter(f => !f.startsWith('.'))
    .map(f => ({ name: f, mtime: fs.statSync(path.join(UPLOADS_DIR, f)).mtimeMs }))
    .sort((a, b) => b.mtime - a.mtime)
    .map(f => ({ url: `/uploads/${f.name}` }));
  res.json(files);
});

// ---- Socket.IO ----
io.on('connection', (socket) => {

  // --- HOST ---
  socket.on('host:createRoom', ({ quizId }, cb) => {
    const quiz = quizStore.getQuiz(quizId);
    if (!quiz) return cb({ error: 'Quiz introuvable' });

    const code = generateRoomCode();
    rooms[code] = {
      quiz,
      orderedQuestions: quiz.questions,
      hostSocketId: socket.id,
      players: {},
      currentQuestionIndex: -1,
      state: 'lobby',
      answers: {},
      currentDisplayed: null,
      questionStartedAt: null,
      timer: null
    };
    socket.join(code);

    const ip = getLocalIp();
    const joinUrl = `http://${ip}:${PORT}/`;

    QRCode.toDataURL(joinUrl, { margin: 1, width: 240 })
      .then(qrDataUrl => {
        cb({ code, title: quiz.title, theme: quiz.theme, questionCount: quiz.questions.length, joinUrl, qrDataUrl });
      })
      .catch(() => {
        cb({ code, title: quiz.title, theme: quiz.theme, questionCount: quiz.questions.length, joinUrl, qrDataUrl: null });
      });
  });

  socket.on('host:startGame', ({ code }) => {
    const room = rooms[code];
    if (!room || room.hostSocketId !== socket.id) return;

    room.orderedQuestions = room.quiz.shuffleQuestions
      ? shuffleArray(room.quiz.questions)
      : room.quiz.questions;

    room.currentQuestionIndex = 0;
    presentQuestion(code);
  });

  socket.on('host:nextQuestion', ({ code }) => {
    const room = rooms[code];
    if (!room || room.hostSocketId !== socket.id) return;
    room.currentQuestionIndex += 1;
    if (room.currentQuestionIndex >= room.orderedQuestions.length) {
      endGame(code);
    } else {
      presentQuestion(code);
    }
  });

  socket.on('host:skipTimer', ({ code }) => {
    const room = rooms[code];
    if (!room || room.hostSocketId !== socket.id) return;
    if (room.state === 'reading') openAnswers(code);
    else if (room.state === 'question') revealAnswer(code);
  });

  // --- PLAYER ---
  socket.on('player:join', ({ code, name, avatar }, cb) => {
    const room = rooms[code];
    if (!room) return cb({ error: "Cette partie n'existe pas." });
    if (room.state !== 'lobby') return cb({ error: 'La partie a déjà commencé.' });
    const cleanName = String(name || '').trim().slice(0, 20) || 'Joueur';
    const cleanAvatar = String(avatar || '🙂').slice(0, 4);

    room.players[socket.id] = { name: cleanName, avatar: cleanAvatar, score: 0, streak: 0, prevRank: null };
    socket.join(code);
    socket.data.roomCode = code;

    io.to(room.hostSocketId).emit('host:playersUpdate', publicPlayerList(room));
    cb({ ok: true, title: room.quiz.title });
  });

  socket.on('player:answer', ({ code, selected }) => {
    const room = rooms[code];
    if (!room || room.state !== 'question') return;
    if (room.answers[socket.id]) return; // une seule réponse validée
    const arr = Array.isArray(selected) ? selected : [selected];
    room.answers[socket.id] = { selected: arr, answeredAt: Date.now() };

    io.to(room.hostSocketId).emit('host:answerReceived', {
      count: Object.keys(room.answers).length,
      total: Object.keys(room.players).length
    });

    maybeAutoReveal(code);
  });

  socket.on('disconnect', () => {
    const code = socket.data.roomCode;
    if (code && rooms[code]) {
      const room = rooms[code];
      if (room.players[socket.id]) {
        delete room.players[socket.id];
        io.to(room.hostSocketId).emit('host:playersUpdate', publicPlayerList(room));
        maybeAutoReveal(code);
      }
      if (room.hostSocketId === socket.id) {
        io.to(code).emit('game:hostLeft');
        clearRoomTimer(room);
        delete rooms[code];
      }
    }
  });
});

server.listen(PORT, '0.0.0.0', () => {
  const ip = getLocalIp();
  console.log(`✅ Kahoot local lancé sur le port ${PORT}`);
  console.log(`   Hôte    : http://localhost:${PORT}/host.html`);
  console.log(`   Admin   : http://localhost:${PORT}/admin/`);
  console.log(`   Joueurs : http://${ip}:${PORT}/`);
});
