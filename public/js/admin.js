// ---- Etat global ----
let quizState = null; // { id, title, shuffleQuestions, questions: [...] }

const qTpl = document.getElementById('questionEditorTemplate');
const optTpl = document.getElementById('optionRowTemplate');

function emptyQuestion(type = 'quiz') {
  const base = { type, question: '', media: null, timeLimit: 20, readTime: 3, points: 1, shuffleAnswers: false };
  if (type === 'true_false') return { ...base, options: ['Vrai', 'Faux'], correctAnswers: [0], allowMultiple: false };
  if (type === 'poll') return { ...base, options: ['Option A', 'Option B'], correctAnswers: [], allowMultiple: false };
  if (type === 'content') return { ...base, body: '', options: [], correctAnswers: [] };
  return { ...base, options: ['Réponse A', 'Réponse B'], correctAnswers: [0], allowMultiple: false };
}

// ---- Navigation d'onglets ----
document.getElementById('tabQuizzesBtn').addEventListener('click', () => switchTab('quizzes'));
document.getElementById('tabHistoryBtn').addEventListener('click', () => switchTab('history'));

function switchTab(tab) {
  document.getElementById('tabQuizzesBtn').classList.toggle('active', tab === 'quizzes');
  document.getElementById('tabHistoryBtn').classList.toggle('active', tab === 'history');
  document.getElementById('viewQuizList').style.display = tab === 'quizzes' ? 'block' : 'none';
  document.getElementById('viewQuizEditor').style.display = 'none';
  document.getElementById('viewHistory').style.display = tab === 'history' ? 'block' : 'none';
  if (tab === 'quizzes') loadQuizList();
  if (tab === 'history') loadHistory();
}

// ---- Liste des quiz ----
function loadQuizList() {
  fetch('/api/quizzes').then(r => r.json()).then(quizzes => {
    const el = document.getElementById('quizList');
    if (quizzes.length === 0) {
      el.innerHTML = '<p class="muted">Aucun quiz pour le moment.</p>';
      return;
    }
    el.innerHTML = quizzes.map(q => `
      <div class="quiz-list-row">
        <span>${escapeHtml(q.title)} <span class="muted">(${q.questionCount} questions)</span></span>
        <div>
          <button class="small secondary" data-edit="${q.id}">Modifier</button>
        </div>
      </div>
    `).join('');
    el.querySelectorAll('[data-edit]').forEach(btn => {
      btn.addEventListener('click', () => openEditor(btn.dataset.edit));
    });
  });
}

document.getElementById('newQuizBtn').addEventListener('click', () => openEditor(null));
document.getElementById('cancelEditBtn').addEventListener('click', () => switchTab('quizzes'));

function openEditor(id) {
  document.getElementById('editorError').textContent = '';
  if (id) {
    fetch(`/api/quizzes/${id}`).then(r => r.json()).then(quiz => {
      quizState = quiz;
      renderEditor();
    });
  } else {
    quizState = { id: null, title: '', shuffleQuestions: false, questions: [emptyQuestion('quiz')] };
    renderEditor();
  }
}

function renderEditor() {
  document.getElementById('viewQuizList').style.display = 'none';
  document.getElementById('viewHistory').style.display = 'none';
  document.getElementById('viewQuizEditor').style.display = 'block';

  document.getElementById('quizTitle').value = quizState.title || '';
  document.getElementById('quizShuffle').checked = !!quizState.shuffleQuestions;
  document.getElementById('deleteQuizBtn').style.display = quizState.id ? 'block' : 'none';

  renderQuestionsList();
}

document.getElementById('quizTitle').addEventListener('input', (e) => {
  if (quizState) quizState.title = e.target.value;
});
document.getElementById('quizShuffle').addEventListener('change', (e) => {
  if (quizState) quizState.shuffleQuestions = e.target.checked;
});

// ---- Rendu de la liste des questions ----
function renderQuestionsList() {
  const container = document.getElementById('questionsList');
  container.innerHTML = '';
  quizState.questions.forEach((q, index) => {
    container.appendChild(renderQuestionEditor(q, index));
  });
}

function renderQuestionEditor(q, index) {
  const node = qTpl.content.firstElementChild.cloneNode(true);
  node.dataset.index = index;
  node.querySelector('.q-position').textContent = index + 1;

  const typeSelect = node.querySelector('.q-type');
  typeSelect.value = q.type;
  node.querySelector('.q-text').value = q.question || '';
  node.querySelector('.q-media').value = (q.media && q.media.url) || '';
  node.querySelector('.q-body').value = q.body || '';
  node.querySelector('.q-readtime').value = q.readTime ?? 3;
  node.querySelector('.q-timelimit').value = q.timeLimit ?? 20;
  node.querySelector('.q-points').value = q.points ?? 1;
  node.querySelector('.q-shuffle-answers').checked = !!q.shuffleAnswers;
  node.querySelector('.q-allow-multiple').checked = !!q.allowMultiple;

  updateFieldVisibility(node, q.type);
  renderOptions(node, q);

  // --- Listeners ---
  typeSelect.addEventListener('change', () => {
    const newType = typeSelect.value;
    quizState.questions[index] = emptyQuestion(newType);
    quizState.questions[index].question = q.question;
    renderQuestionsList();
  });

  node.querySelector('.q-text').addEventListener('input', (e) => { q.question = e.target.value; });
  node.querySelector('.q-media').addEventListener('input', (e) => {
    q.media = e.target.value ? { type: 'image', url: e.target.value } : null;
  });
  node.querySelector('.q-body').addEventListener('input', (e) => { q.body = e.target.value; });
  node.querySelector('.q-readtime').addEventListener('input', (e) => { q.readTime = parseInt(e.target.value, 10) || 0; });
  node.querySelector('.q-timelimit').addEventListener('input', (e) => { q.timeLimit = parseInt(e.target.value, 10) || 5; });
  node.querySelector('.q-points').addEventListener('change', (e) => { q.points = parseInt(e.target.value, 10); });
  node.querySelector('.q-shuffle-answers').addEventListener('change', (e) => { q.shuffleAnswers = e.target.checked; });
  node.querySelector('.q-allow-multiple').addEventListener('change', (e) => {
    q.allowMultiple = e.target.checked;
    if (!q.allowMultiple && q.correctAnswers.length > 1) q.correctAnswers = q.correctAnswers.slice(0, 1);
    renderOptions(node, q);
  });

  node.querySelector('.add-option-btn').addEventListener('click', () => {
    if (q.options.length >= 6) return;
    q.options.push(`Réponse ${String.fromCharCode(65 + q.options.length)}`);
    renderOptions(node, q);
  });

  node.querySelector('.move-up-btn').addEventListener('click', () => {
    if (index === 0) return;
    [quizState.questions[index - 1], quizState.questions[index]] = [quizState.questions[index], quizState.questions[index - 1]];
    renderQuestionsList();
  });
  node.querySelector('.move-down-btn').addEventListener('click', () => {
    if (index === quizState.questions.length - 1) return;
    [quizState.questions[index + 1], quizState.questions[index]] = [quizState.questions[index], quizState.questions[index + 1]];
    renderQuestionsList();
  });
  node.querySelector('.remove-q-btn').addEventListener('click', () => {
    quizState.questions.splice(index, 1);
    renderQuestionsList();
  });

  return node;
}

function updateFieldVisibility(node, type) {
  const isContent = type === 'content';
  const isPoll = type === 'poll';
  const isTrueFalse = type === 'true_false';

  node.querySelector('.q-content-fields').style.display = isContent ? 'block' : 'none';
  node.querySelector('.q-options-fields').style.display = isContent ? 'none' : 'block';
  node.querySelector('.add-option-btn').style.display = (isTrueFalse || isContent) ? 'none' : 'block';
  node.querySelector('.q-timing-fields').style.display = isContent ? 'none' : 'flex';
  node.querySelector('.q-points-field').style.display = (isPoll || isContent) ? 'none' : 'block';
  node.querySelector('.q-shuffle-field').style.display = (isTrueFalse || isContent) ? 'none' : 'flex';
  node.querySelector('.q-multiple-field').style.display = (isTrueFalse || isContent) ? 'none' : 'flex';
}

function renderOptions(node, q) {
  const list = node.querySelector('.q-options-list');
  list.innerHTML = '';
  const isPoll = q.type === 'poll';
  const isTrueFalse = q.type === 'true_false';

  q.options.forEach((opt, i) => {
    const row = optTpl.content.firstElementChild.cloneNode(true);
    const checkbox = row.querySelector('.option-correct');
    const textInput = row.querySelector('.option-text');
    const removeBtn = row.querySelector('.remove-option-btn');

    checkbox.style.display = isPoll ? 'none' : 'inline-block';
    checkbox.checked = q.correctAnswers.includes(i);
    textInput.value = opt;
    textInput.disabled = isTrueFalse;
    removeBtn.style.display = (isTrueFalse || q.options.length <= 2) ? 'none' : 'inline-block';

    checkbox.addEventListener('change', () => {
      if (isPoll) return;
      if (checkbox.checked) {
        if (!q.allowMultiple) {
          q.correctAnswers = [i];
        } else {
          q.correctAnswers.push(i);
        }
      } else {
        q.correctAnswers = q.correctAnswers.filter(x => x !== i);
      }
      renderOptions(node, q);
    });

    textInput.addEventListener('input', () => { q.options[i] = textInput.value; });

    removeBtn.addEventListener('click', () => {
      if (q.options.length <= 2) return;
      q.options.splice(i, 1);
      q.correctAnswers = q.correctAnswers.filter(x => x !== i).map(x => x > i ? x - 1 : x);
      renderOptions(node, q);
    });

    list.appendChild(row);
  });
}

document.getElementById('addQuestionBtn').addEventListener('click', () => {
  quizState.questions.push(emptyQuestion('quiz'));
  renderQuestionsList();
});

// ---- Sauvegarde / suppression ----
document.getElementById('saveQuizBtn').addEventListener('click', () => {
  const errEl = document.getElementById('editorError');
  if (!quizState.title || !quizState.title.trim()) {
    errEl.textContent = 'Le quiz doit avoir un titre.';
    return;
  }
  if (quizState.questions.length === 0) {
    errEl.textContent = 'Ajoute au moins une question.';
    return;
  }

  const method = quizState.id ? 'PUT' : 'POST';
  const url = quizState.id ? `/api/quizzes/${quizState.id}` : '/api/quizzes';

  fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(quizState)
  })
    .then(r => r.json())
    .then(() => switchTab('quizzes'))
    .catch(() => { errEl.textContent = "Erreur lors de l'enregistrement."; });
});

document.getElementById('deleteQuizBtn').addEventListener('click', () => {
  if (!quizState.id) return;
  if (!confirm(`Supprimer le quiz "${quizState.title}" ? Cette action est irréversible.`)) return;
  fetch(`/api/quizzes/${quizState.id}`, { method: 'DELETE' })
    .then(() => switchTab('quizzes'));
});

// ---- Historique ----
function loadHistory() {
  fetch('/api/history').then(r => r.json()).then(history => {
    const el = document.getElementById('historyList');
    if (history.length === 0) {
      el.innerHTML = '<p class="muted">Aucune partie jouée pour le moment.</p>';
      return;
    }
    el.innerHTML = history.map(h => {
      const date = new Date(h.playedAt).toLocaleString('fr-FR');
      const top3 = h.leaderboard.slice(0, 3)
        .map((p, i) => `${i + 1}. ${p.avatar || ''} ${escapeHtml(p.name)} (${p.score} pts)`)
        .join(' — ');
      return `
        <div class="history-row">
          <strong>${escapeHtml(h.quizTitle)}</strong>
          <div class="muted">${date} · ${h.leaderboard.length} joueur(s)</div>
          <div style="margin-top:6px;">${top3}</div>
        </div>
      `;
    }).join('');
  });
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// ---- Init ----
loadQuizList();
