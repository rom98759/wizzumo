const path = require('path');
const fs = require('fs');
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;
const QUIZ_DIR = path.join(__dirname, '..', 'data', 'quizzes');

// ---- Chargement des quiz ----
function loadQuizzes() {
  const quizzes = [];

  const files = fs.readdirSync(QUIZ_DIR)
    .filter(file => file.endsWith('.json'));

  for (const file of files) {
    const filePath = path.join(QUIZ_DIR, file);
    const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));

    if (Array.isArray(data)) {
      quizzes.push(...data);
    } else {
      quizzes.push(data);
    }
  }

  return quizzes;
}

// ---- Etat en mémoire ----
// rooms[code] = {
//   quiz, hostSocketId, players: { socketId: { name, score } },
//   currentQuestionIndex, state: 'lobby'|'question'|'reveal'|'ended',
//   answers: { socketId: { answerIndex, answeredAt } },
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
    id,
    name: p.name,
    score: p.score
  }));
}

function clearRoomTimer(room) {
  if (room.timer) {
    clearTimeout(room.timer);
    room.timer = null;
  }
}

function sendQuestion(code) {
  const room = rooms[code];
  if (!room) return;

  const q = room.quiz.questions[room.currentQuestionIndex];
  if (!q) {
    endGame(code);
    return;
  }

  room.state = 'question';
  room.answers = {};
  room.questionStartedAt = Date.now();

  const payload = {
    index: room.currentQuestionIndex,
    total: room.quiz.questions.length,
    question: q.question,
    options: q.options,
    timeLimit: q.timeLimit
  };

  io.to(code).emit('game:question', payload);

  clearRoomTimer(room);
  room.timer = setTimeout(() => revealAnswer(code), q.timeLimit * 1000);
}

function revealAnswer(code) {
  const room = rooms[code];
  if (!room) return;
  clearRoomTimer(room);

  const q = room.quiz.questions[room.currentQuestionIndex];
  room.state = 'reveal';

  // Calcul des scores : plus on répond vite et juste, plus on gagne de points
  Object.entries(room.answers).forEach(([socketId, ans]) => {
    const player = room.players[socketId];
    if (!player) return;
    if (ans.answerIndex === q.correctAnswer) {
      const elapsed = (ans.answeredAt - room.questionStartedAt) / 1000;
      const timeLimit = q.timeLimit;
      const speedRatio = Math.max(0, (timeLimit - elapsed) / timeLimit);
      const points = Math.round(500 + 500 * speedRatio); // 500 à 1000 points
      player.score += points;
      ans.points = points;
    } else {
      ans.points = 0;
    }
  });

  const results = Object.entries(room.players).map(([id, p]) => ({
    id,
    name: p.name,
    score: p.score,
    lastAnswer: room.answers[id] ? room.answers[id].answerIndex : null,
    lastPoints: room.answers[id] ? room.answers[id].points : 0
  })).sort((a, b) => b.score - a.score);

  io.to(code).emit('game:reveal', {
    correctAnswer: q.correctAnswer,
    leaderboard: results
  });
}

function endGame(code) {
  const room = rooms[code];
  if (!room) return;
  clearRoomTimer(room);
  room.state = 'ended';

  const results = Object.entries(room.players)
    .map(([id, p]) => ({ id, name: p.name, score: p.score }))
    .sort((a, b) => b.score - a.score);

  io.to(code).emit('game:end', { leaderboard: results });
}

// ---- Fichiers statiques ----
app.use(express.static(path.join(__dirname, '..', 'public')));

app.get('/api/quizzes', (req, res) => {
  const quizzes = loadQuizzes();
  res.json(quizzes.map(q => ({ id: q.id, title: q.title, questionCount: q.questions.length })));
});

// ---- Socket.IO ----
io.on('connection', (socket) => {

  // --- HOST ---
  socket.on('host:createRoom', ({ quizId }, cb) => {
    const quizzes = loadQuizzes();
    const quiz = quizzes.find(q => q.id === quizId);
    if (!quiz) return cb({ error: 'Quiz introuvable' });

    const code = generateRoomCode();
    rooms[code] = {
      quiz,
      hostSocketId: socket.id,
      players: {},
      currentQuestionIndex: -1,
      state: 'lobby',
      answers: {},
      questionStartedAt: null,
      timer: null
    };
    socket.join(code);
    cb({ code, title: quiz.title, questionCount: quiz.questions.length });
  });

  socket.on('host:startGame', ({ code }) => {
    const room = rooms[code];
    if (!room || room.hostSocketId !== socket.id) return;
    room.currentQuestionIndex = 0;
    sendQuestion(code);
  });

  socket.on('host:nextQuestion', ({ code }) => {
    const room = rooms[code];
    if (!room || room.hostSocketId !== socket.id) return;
    room.currentQuestionIndex += 1;
    if (room.currentQuestionIndex >= room.quiz.questions.length) {
      endGame(code);
    } else {
      sendQuestion(code);
    }
  });

  socket.on('host:skipTimer', ({ code }) => {
    const room = rooms[code];
    if (!room || room.hostSocketId !== socket.id) return;
    if (room.state === 'question') revealAnswer(code);
  });

  // --- PLAYER ---
  socket.on('player:join', ({ code, name }, cb) => {
    const room = rooms[code];
    if (!room) return cb({ error: "Cette partie n'existe pas." });
    if (room.state !== 'lobby') return cb({ error: 'La partie a déjà commencé.' });
    const cleanName = String(name || '').trim().slice(0, 20) || 'Joueur';

    room.players[socket.id] = { name: cleanName, score: 0 };
    socket.join(code);
    socket.data.roomCode = code;

    io.to(room.hostSocketId).emit('host:playersUpdate', publicPlayerList(room));
    cb({ ok: true, title: room.quiz.title });
  });

  socket.on('player:answer', ({ code, answerIndex }) => {
    const room = rooms[code];
    if (!room || room.state !== 'question') return;
    if (room.answers[socket.id]) return; // une seule réponse
    room.answers[socket.id] = { answerIndex, answeredAt: Date.now() };

    io.to(room.hostSocketId).emit('host:answerReceived', {
      count: Object.keys(room.answers).length,
      total: Object.keys(room.players).length
    });
  });

  socket.on('disconnect', () => {
    const code = socket.data.roomCode;
    if (code && rooms[code]) {
      const room = rooms[code];
      if (room.players[socket.id]) {
        delete room.players[socket.id];
        io.to(room.hostSocketId).emit('host:playersUpdate', publicPlayerList(room));
      }
      if (room.hostSocketId === socket.id) {
        // L'hôte a quitté : on ferme la partie
        io.to(code).emit('game:hostLeft');
        clearRoomTimer(room);
        delete rooms[code];
      }
    }
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`✅ Kahoot local lancé sur le port ${PORT}`);
  console.log(`   Hôte  : http://localhost:${PORT}/host.html`);
  console.log(`   Joueurs (réseau local) : http://<IP-DE-CE-PC>:${PORT}/`);
});
