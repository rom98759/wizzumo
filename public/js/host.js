const socket = io();

let roomCode = null;
let timerInterval = null;

// Dupliqué depuis admin-app/src/themes.js : host.js reste du JS vanilla sans
// étape de build, donc pas d'import ES module possible depuis l'admin.
const THEME_LABELS = { classic: 'Classique', neon: 'Néon', sombre: 'Sombre' };

const screens = {
  setup: document.getElementById('screen-setup'),
  lobby: document.getElementById('screen-lobby'),
  content: document.getElementById('screen-content'),
  reading: document.getElementById('screen-reading'),
  question: document.getElementById('screen-question'),
  reveal: document.getElementById('screen-reveal'),
  poll: document.getElementById('screen-poll'),
  end: document.getElementById('screen-end'),
};

function showScreen(name) {
  Object.values(screens).forEach(s => s.style.display = 'none');
  const isBlockLayout = name === 'question' || name === 'reading' || name === 'content';
  screens[name].style.display = isBlockLayout ? 'block' : 'flex';
  screens[name].style.flexDirection = 'column';
  screens[name].style.alignItems = 'center';
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// --- Charger la liste des quiz ---
fetch('/api/quizzes')
  .then(r => r.json())
  .then(quizzes => {
    const select = document.getElementById('quizSelect');
    if (quizzes.length === 0) {
      select.innerHTML = `<option value="">Aucun quiz — crée-en un dans l'admin</option>`;
      document.getElementById('createRoomBtn').disabled = true;
      return;
    }
    select.innerHTML = quizzes.map(q =>
      `<option value="${q.id}">${escapeHtml(q.title)} (${q.questionCount} questions)</option>`
    ).join('');

    // --- Lancement rapide depuis l'admin (?quiz=<id>&autostart=1) ---
    const params = new URLSearchParams(window.location.search);
    const quizId = params.get('quiz');
    if (quizId && quizzes.some(q => q.id === quizId)) {
      select.value = quizId;
      if (params.get('autostart') === '1') {
        document.getElementById('createRoomBtn').click();
      }
    }
  });

// --- Créer une partie ---
document.getElementById('createRoomBtn').addEventListener('click', () => {
  const quizId = document.getElementById('quizSelect').value;
  if (!quizId) return;
  socket.emit('host:createRoom', { quizId }, (res) => {
    if (res.error) {
      document.getElementById('setupError').textContent = res.error;
      return;
    }
    roomCode = res.code;
    document.getElementById('roomCode').textContent = res.code;
    document.getElementById('lobbyTitle').textContent = res.title;
    const themeBadge = document.getElementById('themeBadge');
    const themeLabel = THEME_LABELS[res.theme];
    if (themeLabel) {
      themeBadge.textContent = `🎨 ${themeLabel}`;
      themeBadge.style.display = 'inline-block';
    } else {
      themeBadge.style.display = 'none';
    }
    if (res.qrDataUrl) {
      document.getElementById('qrImg').src = res.qrDataUrl;
      document.getElementById('qrBox').style.display = 'inline-block';
    }
    document.getElementById('joinUrlText').textContent = `Rejoindre sur ${res.joinUrl} avec le code ${res.code}`;
    showScreen('lobby');
  });
});

socket.on('host:playersUpdate', (players) => {
  document.getElementById('playerCount').textContent = players.length;
  document.getElementById('playerList').innerHTML = players
    .map(p => `<div class="player-chip">${p.avatar || ''} ${escapeHtml(p.name)}</div>`).join('');
  document.getElementById('startGameBtn').disabled = players.length === 0;
});

document.getElementById('startGameBtn').addEventListener('click', () => {
  socket.emit('host:startGame', { code: roomCode });
});

['nextQuestionBtn', 'nextFromPollBtn', 'contentNextBtn'].forEach(id => {
  document.getElementById(id).addEventListener('click', () => {
    socket.emit('host:nextQuestion', { code: roomCode });
  });
});

document.getElementById('skipTimerBtn').addEventListener('click', () => {
  socket.emit('host:skipTimer', { code: roomCode });
});

// --- Diapo de contenu ---
socket.on('game:content', (c) => {
  showScreen('content');
  document.getElementById('cIndex').textContent = c.index + 1;
  document.getElementById('cTotal').textContent = c.total;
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

// --- Lecture de la question (avant ouverture des réponses) ---
socket.on('game:questionPreview', (q) => {
  showScreen('reading');
  document.getElementById('rIndex').textContent = q.index + 1;
  document.getElementById('rTotal').textContent = q.total;
  document.getElementById('rText').textContent = q.question;
  const media = document.getElementById('rMedia');
  if (q.media && q.media.url) {
    media.src = q.media.url;
    media.style.display = 'block';
  } else {
    media.style.display = 'none';
  }
});

// --- Ouverture des réponses ---
socket.on('game:answersOpen', (q) => {
  showScreen('question');
  document.getElementById('qIndex').textContent = document.getElementById('rIndex').textContent;
  document.getElementById('qTotal').textContent = document.getElementById('rTotal').textContent;
  document.getElementById('qText').textContent = document.getElementById('rText').textContent;
  document.getElementById('answerCount').textContent = '0';

  const grid = document.getElementById('hostAnswersGrid');
  grid.className = q.options.length === 2 ? 'answers-grid two-col-tf' : 'answers-grid';
  grid.innerHTML = q.options.map(opt =>
    `<div class="answer-btn">${escapeHtml(opt)}</div>`
  ).join('');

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

function renderLeaderboard(container, leaderboard) {
  container.innerHTML = leaderboard.map((p) => {
    let arrow = '';
    if (p.rankDelta > 0) arrow = `<span class="rank-delta up">▲${p.rankDelta}</span>`;
    else if (p.rankDelta < 0) arrow = `<span class="rank-delta down">▼${Math.abs(p.rankDelta)}</span>`;
    const streakMsg = p.streak >= 2 ? `<div class="streak-msg">🔥 ${p.streak} bonnes réponses de suite !</div>` : '';
    return `
      <div class="leaderboard-row ${p.rank === 1 ? 'top1' : ''}">
        <div class="leaderboard-left">
          <span>${p.rank}. ${p.avatar || ''} ${escapeHtml(p.name)}</span>
          ${arrow}
        </div>
        <span>${p.score} pts</span>
      </div>
      ${streakMsg}
    `;
  }).join('');
}

// --- Reveal (quiz / vrai-faux) ---
socket.on('game:reveal', ({ correctAnswers, leaderboard, scoreGap }) => {
  clearInterval(timerInterval);
  showScreen('reveal');
  document.getElementById('revealTitle').textContent = 'Classement';

  const buttons = document.querySelectorAll('#hostAnswersGrid .answer-btn');
  buttons.forEach((btn, i) => {
    btn.classList.add(correctAnswers.includes(i) ? 'correct' : 'wrong');
  });

  const gapEl = document.getElementById('gapMsg');
  if (scoreGap !== null && scoreGap !== undefined && leaderboard.length >= 2) {
    gapEl.textContent = scoreGap === 0
      ? `⚖️ Égalité parfaite entre les deux premiers !`
      : `📊 Seulement ${scoreGap} points d'écart entre les deux premiers !`;
  } else {
    gapEl.textContent = '';
  }

  renderLeaderboard(document.getElementById('leaderboard'), leaderboard);
});

// --- Résultats de sondage ---
socket.on('game:pollResults', ({ options, counts, leaderboard }) => {
  clearInterval(timerInterval);
  showScreen('poll');
  const total = counts.reduce((a, b) => a + b, 0) || 1;
  document.getElementById('pollResults').innerHTML = options.map((opt, i) => {
    const pct = Math.round((counts[i] / total) * 100);
    return `
      <div class="poll-bar-row">
        <div class="poll-bar-label"><span>${escapeHtml(opt)}</span><span>${counts[i]} (${pct}%)</span></div>
        <div class="poll-bar-bg"><div class="poll-bar-fill" style="width:${pct}%"></div></div>
      </div>
    `;
  }).join('');
});

// --- Fin de partie ---
socket.on('game:end', ({ leaderboard }) => {
  showScreen('end');
  const podiumEl = document.getElementById('podium');
  const top3 = leaderboard.slice(0, 3);
  podiumEl.innerHTML = top3.map(p => `
    <div class="podium-step podium-${p.rank}">
      <div class="avatar">${p.avatar || ''}</div>
      <div class="name">${escapeHtml(p.name)}</div>
      <div class="score">${p.score} pts</div>
    </div>
  `).join('');

  renderLeaderboard(document.getElementById('finalLeaderboard'), leaderboard);
});
