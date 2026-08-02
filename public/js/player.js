const socket = io();

const AVATARS = ['🙂','😎','🤖','🦊','🐼','🐸','🦁','🐵','🦄','🐙','🐯','🐨'];

let roomCode = null;
let myScore = 0;
let hasAnswered = false;
let timerInterval = null;
let currentType = 'quiz';
let allowMultiple = false;
let selectedIndices = [];

const screens = {
  join: document.getElementById('screen-join'),
  waiting: document.getElementById('screen-waiting'),
  content: document.getElementById('screen-content'),
  reading: document.getElementById('screen-reading'),
  question: document.getElementById('screen-question'),
  reveal: document.getElementById('screen-reveal'),
  pollThanks: document.getElementById('screen-poll-thanks'),
  end: document.getElementById('screen-end'),
};

function showScreen(name) {
  Object.values(screens).forEach(s => s.style.display = 'none');
  screens[name].style.display = 'flex';
  screens[name].style.flexDirection = 'column';
  screens[name].style.alignItems = 'center';
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// --- Avatar picker ---
let selectedAvatar = AVATARS[0];
const avatarGrid = document.getElementById('avatarGrid');
avatarGrid.innerHTML = AVATARS.map((a, i) =>
  `<div class="avatar-option ${i === 0 ? 'selected' : ''}" data-avatar="${a}">${a}</div>`
).join('');
avatarGrid.querySelectorAll('.avatar-option').forEach(el => {
  el.addEventListener('click', () => {
    avatarGrid.querySelectorAll('.avatar-option').forEach(x => x.classList.remove('selected'));
    el.classList.add('selected');
    selectedAvatar = el.dataset.avatar;
  });
});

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

  socket.emit('player:join', { code, name, avatar: selectedAvatar }, (res) => {
    if (res.error) {
      errEl.textContent = res.error;
      return;
    }
    roomCode = code;
    document.getElementById('waitingTitle').textContent = res.title;
    showScreen('waiting');
  });
}

// --- Diapo de contenu ---
socket.on('game:content', (c) => {
  showScreen('content');
  document.getElementById('cTitle').textContent = c.question;
  document.getElementById('cBody').textContent = c.body || '';
  const media = document.getElementById('cMedia');
  if (c.media && c.media.url) {
    media.src = c.media.url;
    media.style.display = 'block';
  } else {
    media.style.display = 'none';
  }
});

// --- Lecture (avant ouverture des réponses) ---
socket.on('game:questionPreview', (q) => {
  showScreen('reading');
  document.getElementById('rText').textContent = q.question;
});

// --- Ouverture des réponses ---
socket.on('game:answersOpen', (q) => {
  hasAnswered = false;
  selectedIndices = [];
  currentType = q.type;
  allowMultiple = !!q.allowMultiple;

  showScreen('question');
  document.getElementById('answeredMsg').style.display = 'none';
  document.getElementById('confirmMultiBtn').style.display = allowMultiple ? 'block' : 'none';
  document.getElementById('confirmMultiBtn').disabled = true;

  const grid = document.getElementById('playerAnswersGrid');
  grid.className = q.options.length === 2 ? 'answers-grid two-col-tf' : 'answers-grid';
  grid.style.display = 'grid';
  grid.innerHTML = q.options.map((opt, i) =>
    `<button class="answer-btn" data-index="${i}">${escapeHtml(opt)}</button>`
  ).join('');

  grid.querySelectorAll('.answer-btn').forEach(btn => {
    btn.addEventListener('click', () => onAnswerClick(btn));
  });

  startTimerBar(q.timeLimit);
});

function onAnswerClick(btn) {
  if (hasAnswered) return;
  const index = parseInt(btn.dataset.index, 10);

  if (!allowMultiple) {
    hasAnswered = true;
    submitAnswer([index]);
    return;
  }

  // Sélection multiple : toggle + bouton Valider
  if (selectedIndices.includes(index)) {
    selectedIndices = selectedIndices.filter(i => i !== index);
    btn.classList.remove('picked');
  } else {
    selectedIndices.push(index);
    btn.classList.add('picked');
  }
  document.getElementById('confirmMultiBtn').disabled = selectedIndices.length === 0;
}

document.getElementById('confirmMultiBtn').addEventListener('click', () => {
  if (hasAnswered || selectedIndices.length === 0) return;
  hasAnswered = true;
  submitAnswer(selectedIndices);
});

function submitAnswer(selected) {
  socket.emit('player:answer', { code: roomCode, selected });
  document.getElementById('playerAnswersGrid').style.display = 'none';
  document.getElementById('confirmMultiBtn').style.display = 'none';
  document.getElementById('answeredMsg').style.display = 'block';
}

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

// --- Reveal (quiz / vrai-faux) ---
socket.on('game:reveal', ({ leaderboard }) => {
  clearInterval(timerInterval);
  showScreen('reveal');

  const me = leaderboard.find(p => p.id === socket.id);
  if (me) {
    myScore = me.score;
    document.getElementById('revealResult').textContent = me.isCorrect ? '✅ Bonne réponse !' : '❌ Mauvaise réponse';
    document.getElementById('revealPoints').textContent = me.isCorrect ? `+${me.points} points` : '+0 point';
    document.getElementById('revealStreak').textContent = (me.isCorrect && me.streak >= 2) ? `🔥 ${me.streak} bonnes réponses de suite !` : '';
    document.getElementById('myScore').textContent = myScore;
    document.getElementById('myRank').textContent = `${me.rank}e / ${leaderboard.length}`;
  }
});

// --- Résultats de sondage : pas de score, juste un merci ---
socket.on('game:pollResults', () => {
  clearInterval(timerInterval);
  showScreen('pollThanks');
});

socket.on('game:end', ({ leaderboard }) => {
  showScreen('end');
  const me = leaderboard.find(p => p.id === socket.id);
  if (me) {
    document.getElementById('myFinalRank').textContent = `Tu termines ${me.rank}e avec ${me.score} points !`;
  }
  document.getElementById('finalLeaderboard').innerHTML = leaderboard.map((p) => `
    <div class="leaderboard-row ${p.rank === 1 ? 'top1' : ''}">
      <span>${p.rank}. ${p.avatar || ''} ${escapeHtml(p.name)}</span>
      <span>${p.score} pts</span>
    </div>
  `).join('');
});

socket.on('game:hostLeft', () => {
  alert("L'hôte a quitté la partie.");
  location.reload();
});
