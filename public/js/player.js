const socket = io();

let roomCode = null;
let myScore = 0;
let hasAnswered = false;
let timerInterval = null;

const screens = {
  join: document.getElementById('screen-join'),
  waiting: document.getElementById('screen-waiting'),
  question: document.getElementById('screen-question'),
  reveal: document.getElementById('screen-reveal'),
  end: document.getElementById('screen-end'),
};

function showScreen(name) {
  Object.values(screens).forEach(s => s.style.display = 'none');
  screens[name].style.display = 'flex';
  screens[name].style.flexDirection = 'column';
  screens[name].style.alignItems = 'center';
}

document.getElementById('joinBtn').addEventListener('click', joinRoom);
document.getElementById('nameInput').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') joinRoom();
});

function joinRoom() {
  const code = document.getElementById('codeInput').value.trim();
  const name = document.getElementById('nameInput').value.trim();
  const errEl = document.getElementById('joinError');
  errEl.textContent = '';

  if (!code || !name) {
    errEl.textContent = 'Entre un code et un pseudo.';
    return;
  }

  socket.emit('player:join', { code, name }, (res) => {
    if (res.error) {
      errEl.textContent = res.error;
      return;
    }
    roomCode = code;
    document.getElementById('waitingTitle').textContent = res.title;
    showScreen('waiting');
  });
}

socket.on('game:question', (q) => {
  hasAnswered = false;
  showScreen('question');
  document.getElementById('qIndex').textContent = q.index + 1;
  document.getElementById('qTotal').textContent = q.total;
  document.getElementById('answeredMsg').style.display = 'none';

  const grid = document.getElementById('playerAnswersGrid');
  grid.style.display = 'grid';
  grid.innerHTML = q.options.map((opt, i) =>
    `<button class="answer-btn" data-index="${i}">${escapeHtml(opt)}</button>`
  ).join('');

  grid.querySelectorAll('.answer-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      if (hasAnswered) return;
      hasAnswered = true;
      const index = parseInt(btn.dataset.index, 10);
      socket.emit('player:answer', { code: roomCode, answerIndex: index });
      grid.style.display = 'none';
      document.getElementById('answeredMsg').style.display = 'block';
    });
  });

  startTimerBar(q.timeLimit);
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

socket.on('game:reveal', ({ leaderboard }) => {
  clearInterval(timerInterval);
  showScreen('reveal');

  const me = leaderboard.find(p => p.id === socket.id);
  if (me) {
    myScore = me.score;
    const correct = me.lastPoints > 0;
    document.getElementById('revealResult').textContent = correct ? '✅ Bonne réponse !' : '❌ Mauvaise réponse';
    document.getElementById('revealPoints').textContent = correct ? `+${me.lastPoints} points` : '+0 point';
    document.getElementById('myScore').textContent = myScore;
  }
});

socket.on('game:end', ({ leaderboard }) => {
  showScreen('end');
  document.getElementById('finalLeaderboard').innerHTML = leaderboard.map((p, i) => `
    <div class="leaderboard-row ${i === 0 ? 'top1' : ''}">
      <span>${i + 1}. ${escapeHtml(p.name)}</span>
      <span>${p.score} pts</span>
    </div>
  `).join('');
});

socket.on('game:hostLeft', () => {
  alert("L'hôte a quitté la partie.");
  location.reload();
});

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}
