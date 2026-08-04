const path = require('path');
const os = require('os');
const fs = require('fs');
const crypto = require('crypto');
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
//   quiz, orderedQuestions, hostId, hostToken, hostSocketId, hostDisconnected, hostDisconnectTimer,
//   players: { playerId: { name, avatar, score, streak, prevRank, token, socketId, disconnected, disconnectTimer } },
//   currentQuestionIndex, state: 'lobby'|'reading'|'question'|'reveal'|'content'|'ended',
//   answers: { playerId: { selected: [idx], answeredAt } },
//   currentDisplayed: { options, correctAnswers, type, points },
//   questionStartedAt, timer,
//   lastBroadcast: { event, payload } | null  -- dernier game:* envoyé à la room, pour la reconnexion
// }
const rooms = {};

// Délai de grâce avant de considérer un joueur/hôte déconnecté comme parti
// pour de bon (le temps de survivre à un refresh ou une coupure Wi-Fi brève).
const DISCONNECT_GRACE_MS = 25000;

function generateRoomCode() {
  let code;
  do {
    code = String(Math.floor(1000 + Math.random() * 9000));
  } while (rooms[code]);
  return code;
}

function publicPlayerList(room) {
  return Object.entries(room.players).map(([id, p]) => ({
    id, name: p.name, avatar: p.avatar, score: p.score, disconnected: !!p.disconnected
  }));
}

function clearRoomTimer(room) {
  if (room.timer) {
    clearTimeout(room.timer);
    room.timer = null;
  }
}

// Rejoue le dernier événement de jeu diffusé à la room pour un socket qui
// vient de se (re)connecter, en corrigeant le temps restant si une question
// est en cours (le timer est piloté côté serveur via questionStartedAt).
function replayLastBroadcast(socket, room) {
  if (!room.lastBroadcast) return;
  const { event, payload } = room.lastBroadcast;
  let outgoing = payload;
  if (event === 'game:answersOpen' && room.state === 'question') {
    outgoing = { ...payload };
    if (room.questionStartedAt) {
      const elapsed = (Date.now() - room.questionStartedAt) / 1000;
      outgoing.remainingSec = Math.max(0, payload.timeLimit - elapsed);
    }
    if (socket.data.playerId) {
      outgoing.alreadyAnswered = !!room.answers[socket.data.playerId];
    }
    outgoing.answeredCount = activeAnswerCount(room);
    outgoing.activeTotal = activePlayerCount(room);
  }
  socket.emit(event, outgoing);
}

function broadcastGame(code, event, payload) {
  const room = rooms[code];
  if (!room) return;
  room.lastBroadcast = { event, payload };
  io.to(code).emit(event, payload);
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
    broadcastGame(code, 'game:content', {
      index: room.currentQuestionIndex,
      total: totalCount,
      question: q.question,
      body: q.body,
      media: q.media
    });
    return;
  }

  room.state = 'reading';
  broadcastGame(code, 'game:questionPreview', {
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

  broadcastGame(code, 'game:answersOpen', {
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

function activePlayerCount(room) {
  return Object.values(room.players).filter(p => !p.disconnected).length;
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
    broadcastGame(code, 'game:pollResults', {
      options: disp.options,
      counts,
      leaderboard: computeLeaderboard(room)
    });
    return;
  }

  // --- Quiz / Vrai-Faux : scoring ---
  const perPlayerResult = {};
  Object.entries(room.players).forEach(([playerId]) => {
    const ans = room.answers[playerId];
    const selected = ans ? ans.selected : [];
    const isCorrect = ans && sameSet(selected, disp.correctAnswers);
    const player = room.players[playerId];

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

    perPlayerResult[playerId] = {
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

  const answerCounts = disp.options.map(() => 0);
  Object.values(room.answers).forEach(ans => {
    (ans.selected || []).forEach(idx => { if (answerCounts[idx] !== undefined) answerCounts[idx] += 1; });
  });

  broadcastGame(code, 'game:reveal', {
    correctAnswers: disp.correctAnswers,
    options: disp.options,
    answerCounts,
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
  broadcastGame(code, 'game:end', { leaderboard });

  historyStore.addEntry({
    quizTitle: room.quiz.title,
    quizId: room.quiz.id,
    leaderboard: leaderboard.map(p => ({ name: p.name, avatar: p.avatar, score: p.score }))
  });
}

function activeAnswerCount(room) {
  return Object.keys(room.answers).filter(id => room.players[id] && !room.players[id].disconnected).length;
}

function maybeAutoReveal(code) {
  const room = rooms[code];
  if (!room || room.state !== 'question') return;
  const totalPlayers = activePlayerCount(room);
  const totalAnswers = activeAnswerCount(room);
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
    const hostId = crypto.randomUUID();
    const hostToken = crypto.randomUUID();
    rooms[code] = {
      quiz,
      orderedQuestions: quiz.questions,
      hostId,
      hostToken,
      hostSocketId: socket.id,
      hostDisconnected: false,
      hostDisconnectTimer: null,
      players: {},
      currentQuestionIndex: -1,
      state: 'lobby',
      answers: {},
      currentDisplayed: null,
      questionStartedAt: null,
      timer: null,
      lastBroadcast: null
    };
    socket.join(code);
    socket.data.roomCode = code;
    socket.data.hostId = hostId;

    const ip = getLocalIp();
    const joinUrl = `http://${ip}:${PORT}/`;

    QRCode.toDataURL(joinUrl, { margin: 1, width: 240 })
      .then(qrDataUrl => {
        cb({ code, title: quiz.title, theme: quiz.theme, shuffleQuestions: quiz.shuffleQuestions, questionCount: quiz.questions.length, joinUrl, qrDataUrl, hostId, hostToken });
      })
      .catch(() => {
        cb({ code, title: quiz.title, theme: quiz.theme, shuffleQuestions: quiz.shuffleQuestions, questionCount: quiz.questions.length, joinUrl, qrDataUrl: null, hostId, hostToken });
      });
  });

  socket.on('host:rejoin', ({ code, hostId, hostToken }, cb) => {
    const room = rooms[code];
    if (!room) return cb({ error: "Cette partie n'existe plus." });
    if (room.hostId !== hostId || room.hostToken !== hostToken) return cb({ error: 'Session hôte invalide.' });

    if (room.hostDisconnectTimer) {
      clearTimeout(room.hostDisconnectTimer);
      room.hostDisconnectTimer = null;
    }
    room.hostDisconnected = false;
    room.hostSocketId = socket.id;
    socket.join(code);
    socket.data.roomCode = code;
    socket.data.hostId = hostId;

    const ip = getLocalIp();
    cb({
      ok: true,
      title: room.quiz.title,
      theme: room.quiz.theme,
      shuffleQuestions: room.quiz.shuffleQuestions,
      joinUrl: `http://${ip}:${PORT}/`
    });
    io.to(room.hostSocketId).emit('host:playersUpdate', publicPlayerList(room));
    replayLastBroadcast(socket, room);
  });

  socket.on('host:startGame', ({ code, shuffleQuestions }) => {
    const room = rooms[code];
    if (!room || room.hostSocketId !== socket.id) return;

    const shouldShuffle = typeof shuffleQuestions === 'boolean' ? shuffleQuestions : room.quiz.shuffleQuestions;
    room.orderedQuestions = shouldShuffle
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

    const playerId = crypto.randomUUID();
    const playerToken = crypto.randomUUID();
    room.players[playerId] = {
      name: cleanName, avatar: cleanAvatar, score: 0, streak: 0, prevRank: null,
      token: playerToken, socketId: socket.id, disconnected: false, disconnectTimer: null
    };
    socket.join(code);
    socket.data.roomCode = code;
    socket.data.playerId = playerId;

    io.to(room.hostSocketId).emit('host:playersUpdate', publicPlayerList(room));
    cb({ ok: true, title: room.quiz.title, playerId, playerToken });
  });

  socket.on('player:rejoin', ({ code, playerId, playerToken }, cb) => {
    const room = rooms[code];
    if (!room) return cb({ error: "Cette partie n'existe plus." });
    const player = room.players[playerId];
    if (!player || player.token !== playerToken) return cb({ error: 'Session invalide.' });

    if (player.disconnectTimer) {
      clearTimeout(player.disconnectTimer);
      player.disconnectTimer = null;
    }
    player.disconnected = false;
    player.socketId = socket.id;
    socket.join(code);
    socket.data.roomCode = code;
    socket.data.playerId = playerId;

    cb({ ok: true, title: room.quiz.title });
    io.to(room.hostSocketId).emit('host:playersUpdate', publicPlayerList(room));
    replayLastBroadcast(socket, room);
  });

  socket.on('player:answer', ({ code, selected }) => {
    const room = rooms[code];
    const playerId = socket.data.playerId;
    if (!room || !playerId || room.state !== 'question') return;
    if (room.answers[playerId]) return; // une seule réponse validée
    const arr = Array.isArray(selected) ? selected : [selected];
    room.answers[playerId] = { selected: arr, answeredAt: Date.now() };

    io.to(room.hostSocketId).emit('host:answerReceived', {
      count: activeAnswerCount(room),
      total: activePlayerCount(room)
    });

    maybeAutoReveal(code);
  });

  socket.on('disconnect', () => {
    const code = socket.data.roomCode;
    const room = rooms[code];
    if (!room) return;

    const { playerId, hostId } = socket.data;

    // Ne marquer déconnecté que si ce socket est toujours celui enregistré
    // pour ce joueur/hôte (évite qu'un vieux socket, déconnecté après un
    // rejoin réussi sur un nouveau socket, n'écrase l'état "reconnecté").
    if (playerId && room.players[playerId] && room.players[playerId].socketId === socket.id) {
      const player = room.players[playerId];
      player.disconnected = true;
      io.to(room.hostSocketId).emit('host:playersUpdate', publicPlayerList(room));
      maybeAutoReveal(code);

      player.disconnectTimer = setTimeout(() => {
        const currentRoom = rooms[code];
        if (!currentRoom || !currentRoom.players[playerId] || !currentRoom.players[playerId].disconnected) return;
        delete currentRoom.players[playerId];
        io.to(currentRoom.hostSocketId).emit('host:playersUpdate', publicPlayerList(currentRoom));
        maybeAutoReveal(code);
      }, DISCONNECT_GRACE_MS);
    }

    if (hostId && room.hostId === hostId && room.hostSocketId === socket.id) {
      room.hostDisconnected = true;
      room.hostDisconnectTimer = setTimeout(() => {
        const currentRoom = rooms[code];
        if (!currentRoom || !currentRoom.hostDisconnected) return;
        io.to(code).emit('game:hostLeft');
        clearRoomTimer(currentRoom);
        Object.values(currentRoom.players).forEach(p => {
          if (p.disconnectTimer) clearTimeout(p.disconnectTimer);
        });
        delete rooms[code];
      }, DISCONNECT_GRACE_MS);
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
