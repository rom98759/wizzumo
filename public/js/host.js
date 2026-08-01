const socket = io();

let roomCode = null;
let currentTimeLimit = 0;
let timerInterval = null;

const screens = {
  setup: document.getElementById('screen-setup'),
  lobby: document.getElementById('screen-lobby'),
  question: document.getElementById('screen-question'),
  reveal: document.getElementById('screen-reveal'),
  end: document.getElementById('screen-end'),
};

function showScreen(name) {
  Object.values(screens).forEach(s => s.style.display = 'none');
  screens[name].style.display = name === 'question' ? 'block' : 'flex';
  screens[name].style.flexDirection = 'column';
  screens[name].style.alignItems = 'center';
}

// --- Charger la liste des quiz ---
fetch('/api/quizzes')
  .then(r => r.json())
  .then(quizzes => {
    const select = document.getElementById('quizSelect');
    select.innerHTML = quizzes.map(q =>
      `<option value="${q.id}">${q.title} (${q.questionCount} questions)</option>`
    ).join('');
  });

// --- Créer une partie ---
document.getElementById('createRoomBtn').addEventListener('click', () => {
  const quizId = document.getElementById('quizSelect').value;
  socket.emit('host:createRoom', { quizId }, (res) => {
    if (res.error) {
      document.getElementById('setupError').textContent = res.error;
      return;
    }
    roomCode = res.code;
    document.getElementById('roomCode').textContent = res.code;
    document.getElementById('lobbyTitle').textContent = res.title;
    showScreen('lobby');
  });
});

socket.on('host:playersUpdate', (players) => {
  document.getElementById('playerCount').textContent = players.length;
  document.getElementById('playerList').innerHTML = players
    .map(p => `<div class="player-chip">${escapeHtml(p.name)}</div>`).join('');
  document.getElementById('startGameBtn').disabled = players.length === 0;
});

document.getElementById('startGameBtn').addEventListener('click', () => {
  socket.emit('host:startGame', { code: roomCode });
});

document.getElementById('nextQuestionBtn').addEventListener('click', () => {
  socket.emit('host:nextQuestion', { code: roomCode });
});

document.getElementById('skipTimerBtn').addEventListener('click', () => {
  socket.emit('host:skipTimer', { code: roomCode });
});

// --- Question ---
socket.on('game:question', (q) => {
  showScreen('question');
  document.getElementById('qIndex').textContent = q.index + 1;
  document.getElementById('qTotal').textContent = q.total;
  document.getElementById('qText').textContent = q.question;
  document.getElementById('answerCount').textContent = '0';

  const grid = document.getElementById('hostAnswersGrid');
  grid.innerHTML = q.options.map(opt =>
    `<div class="answer-btn">${escapeHtml(opt)}</div>`
  ).join('');

  currentTimeLimit = q.timeLimit;
  startTimerBar(q.timeLimit);
});

socket.on('host:answerReceived', ({ count, total }) => {
  document.getElementById('answerCount').textContent = count;
  document.getElementById('totalPlayers').textContent = total;
});

function startTimerBar(seconds) {
  clearInterval(timerInterval);
  const bar = document.getElementById('timerBar');
  const start = Date.now();
  bar.style.width = '100%';
  timerInterval = setInterval(() => {
    const elapsed = (Date.now() - start) / 1000;
    const pct = Math.max(0, 100 - (elapsed / seconds) * 100);
    bar.style.width = pct + '%';
    if (pct <= 0) clearInterval(timerInterval);
  }, 100);
}

// --- Reveal ---
socket.on('game:reveal', ({ correctAnswer, leaderboard }) => {
  clearInterval(timerInterval);
  showScreen('reveal');

  const buttons = document.querySelectorAll('#hostAnswersGrid .answer-btn');
  buttons.forEach((btn, i) => {
    btn.classList.add(i === correctAnswer ? 'correct' : 'wrong');
  });

  const list = document.getElementById('leaderboard');
  list.innerHTML = leaderboard.map((p, i) => `
    <div class="leaderboard-row ${i === 0 ? 'top1' : ''}">
      <span>${i + 1}. ${escapeHtml(p.name)}</span>
      <span>${p.score} pts</span>
    </div>
  `).join('');
});

// --- Fin de partie ---
socket.on('game:end', ({ leaderboard }) => {
  showScreen('end');
  document.getElementById('finalLeaderboard').innerHTML = leaderboard.map((p, i) => `
    <div class="leaderboard-row ${i === 0 ? 'top1' : ''}">
      <span>${i + 1}. ${escapeHtml(p.name)}</span>
      <span>${p.score} pts</span>
    </div>
  `).join('');
});

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}
