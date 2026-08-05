# Grille de cartes pour la sélection des quiz (admin) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remplacer la liste texte des quiz dans l'admin (`QuizListView.jsx`) par une grille de cartes dont le bandeau reprend la couleur du thème du quiz.

**Architecture:** Le backend expose `theme` en plus de `id`/`title`/`questionCount` sur `GET /api/quizzes`. Côté front, un nouveau composant présentational `QuizCard.jsx` (suit le pattern de `QuizEditor/SlideListItem.jsx`) rend une carte à partir d'un quiz + de `shared/themes.js` (mêmes valeurs de couleur que `ThemePicker.jsx`, appliquées en `style` inline plutôt qu'en classes CSS par thème). `QuizListView.jsx` garde son fetch et ses états, ajoute une recherche client-side, et boucle sur `QuizCard` dans une grille CSS.

**Tech Stack:** React + Vite (admin-app), Express (server/server.js), CSS vanilla (public/css/style.css) — pas de nouvelle dépendance.

## Global Constraints

- Aucun test automatisé dans ce projet (`CLAUDE.md` : "Il n'y a ni tests, ni linter configurés"). Chaque tâche se vérifie manuellement (requête HTTP ou navigateur), pas de fichier de test à créer.
- Pas de nouvelle dépendance npm.
- Couleurs de thème strictement reprises de `shared/themes.js` (`THEMES[].colors.primary/accent`) — aucune couleur inventée.
- Pas de nouvelle action sur la carte (pas de suppression rapide) — seulement Jouer/Modifier, comme aujourd'hui.

---

### Task 1: Exposer `theme` dans l'API `GET /api/quizzes`

**Files:**
- Modify: `server/server.js:316-319`

**Interfaces:**
- Produces: la réponse JSON de `GET /api/quizzes` contient désormais un champ `theme` (string, ex. `"classic"`) par quiz, en plus de `id`/`title`/`questionCount` déjà présents. Consommé par `QuizCard.jsx` (Task 2).

- [ ] **Step 1: Modifier la route**

Dans `server/server.js`, remplacer :

```js
app.get('/api/quizzes', (req, res) => {
  const quizzes = quizStore.listQuizzes();
  res.json(quizzes.map(q => ({ id: q.id, title: q.title, questionCount: q.questions.length })));
});
```

par :

```js
app.get('/api/quizzes', (req, res) => {
  const quizzes = quizStore.listQuizzes();
  res.json(quizzes.map(q => ({ id: q.id, title: q.title, questionCount: q.questions.length, theme: q.theme })));
});
```

(`q.theme` est déjà normalisé par `quizStore.normalizeQuiz`, défaut `"classic"` — aucun autre changement nécessaire dans `quizStore.js`.)

- [ ] **Step 2: Vérifier manuellement**

Run: `npm start` (dans un terminal), puis dans un autre :
```bash
curl -s http://localhost:3000/api/quizzes | head -c 500
```
Expected: chaque objet du tableau JSON contient une clé `"theme"` (ex. `"theme":"classic"`) en plus de `id`/`title`/`questionCount`.

- [ ] **Step 3: Commit**

```bash
git add server/server.js
git commit -m "feat: expose quiz theme in GET /api/quizzes"
```

---

### Task 2: Grille de cartes côté admin (`QuizCard.jsx` + `QuizListView.jsx` + CSS)

**Files:**
- Create: `admin-app/src/components/QuizCard.jsx`
- Modify: `admin-app/src/components/QuizListView.jsx` (réécriture complète)
- Modify: `public/css/style.css:421` (remplace `.quiz-list-row` par les nouvelles règles)

**Interfaces:**
- Consumes: `getQuizzes()` de `admin-app/src/api.js` (retourne désormais `{id, title, questionCount, theme}[]`, cf. Task 1) ; `THEMES`/`DEFAULT_THEME_ID` de `@shared/themes.js` (`{id, label, colors: {primary, accent, bg}}[]`).
- Produces: `QuizCard({ quiz, onEdit })` — composant présentational, pas d'état interne. `quiz` a la forme `{id, title, questionCount, theme}`. `onEdit(id)` est appelé au clic sur "Modifier". Le lien "Jouer" est un `<a>` natif (pas de callback).

- [ ] **Step 1: Ajouter les styles CSS**

Dans `public/css/style.css`, remplacer la ligne 421 :

```css
.quiz-list-row { display: flex; justify-content: space-between; align-items: center; padding: 10px 0; border-bottom: 1px solid rgba(255,255,255,0.1); }
```

par :

```css
.quiz-toolbar { margin-bottom: 16px; }
.quiz-toolbar input { margin: 0; }
.quiz-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
  gap: 14px;
}
.quiz-card {
  background: rgba(255,255,255,0.06);
  border: 1px solid rgba(255,255,255,0.09);
  border-radius: 12px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  transition: transform 0.15s ease, border-color 0.15s ease;
}
.quiz-card:hover, .quiz-card:focus-within { transform: translateY(-3px); border-color: rgba(255,255,255,0.22); }
.quiz-card-poster {
  height: 76px;
  display: flex;
  align-items: flex-end;
  padding: 8px 10px;
  font-size: 22px;
  font-weight: 800;
  color: rgba(255,255,255,0.9);
}
.quiz-card-body { padding: 12px 12px 13px; display: flex; flex-direction: column; gap: 8px; }
.quiz-card-title { font-size: 14.5px; font-weight: 700; line-height: 1.3; }
.quiz-card-meta { display: flex; justify-content: space-between; align-items: center; }
.theme-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  font-weight: 700;
  color: var(--gray);
  background: rgba(255,255,255,0.06);
  padding: 3px 9px 3px 7px;
  border-radius: 999px;
}
.theme-dot { width: 8px; height: 8px; border-radius: 50%; flex: none; }
.quiz-card-actions {
  display: flex;
  gap: 6px;
  margin-top: auto;
  padding-top: 4px;
  opacity: 0;
  transform: translateY(2px);
  transition: opacity 0.15s ease, transform 0.15s ease;
}
.quiz-card:hover .quiz-card-actions, .quiz-card:focus-within .quiz-card-actions { opacity: 1; transform: none; }
.quiz-card-actions .small { flex: 1; margin: 0; text-align: center; }
.quiz-card-new {
  border: 1.5px dashed rgba(255,255,255,0.22);
  background: transparent;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 148px;
  color: var(--gray);
  font-weight: 700;
  font-size: 13.5px;
  cursor: pointer;
}
.quiz-card-new:hover { border-color: var(--blue); color: var(--white); }
.quiz-card-new .plus { font-size: 26px; font-weight: 400; line-height: 1; }
```

(`.quiz-card-actions .small` neutralise juste la marge par défaut de `button.small`/`a.small` pour qu'ils se répartissent dans la ligne d'actions — les styles de base `.small`/`.secondary` existants, définis plus haut dans le fichier, restent inchangés et sont réutilisés tels quels.)

- [ ] **Step 2: Créer `QuizCard.jsx`**

Créer `admin-app/src/components/QuizCard.jsx` :

```jsx
import { THEMES, DEFAULT_THEME_ID } from '@shared/themes.js';

export default function QuizCard({ quiz, onEdit }) {
  const theme = THEMES.find((t) => t.id === quiz.theme) || THEMES.find((t) => t.id === DEFAULT_THEME_ID);

  return (
    <div className="quiz-card">
      <div
        className="quiz-card-poster"
        style={{ background: `linear-gradient(135deg, ${theme.colors.primary}, ${theme.colors.accent})` }}
      >
        {quiz.title.trim().charAt(0).toUpperCase()}
      </div>
      <div className="quiz-card-body">
        <div className="quiz-card-title">{quiz.title}</div>
        <div className="quiz-card-meta">
          <span className="theme-chip">
            <span className="theme-dot" style={{ background: theme.colors.accent }} />
            {theme.label}
          </span>
          <span className="muted">{quiz.questionCount} questions</span>
        </div>
        <div className="quiz-card-actions">
          <a className="small" href={`/host.html?quiz=${encodeURIComponent(quiz.id)}&autostart=1`}>▶️ Jouer</a>
          <button className="small secondary" onClick={() => onEdit(quiz.id)}>Modifier</button>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Réécrire `QuizListView.jsx`**

Remplacer le contenu de `admin-app/src/components/QuizListView.jsx` par :

```jsx
import { useEffect, useState } from 'react';
import { getQuizzes } from '../api.js';
import QuizCard from './QuizCard.jsx';

export default function QuizListView({ onEdit, onNew }) {
  const [quizzes, setQuizzes] = useState(null);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    getQuizzes()
      .then(setQuizzes)
      .catch((e) => setError(e.message));
  }, []);

  const term = search.trim().toLowerCase();
  const filtered = quizzes ? quizzes.filter((q) => q.title.toLowerCase().includes(term)) : [];

  return (
    <div className="admin-card">
      <div className="quiz-toolbar">
        <input
          type="text"
          placeholder="Rechercher un quiz…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      {error && <p className="error-msg">{error}</p>}
      {quizzes === null && !error && <p className="muted">Chargement…</p>}
      {quizzes && quizzes.length === 0 && <p className="muted">Aucun quiz pour le moment.</p>}
      {quizzes && quizzes.length > 0 && filtered.length === 0 && (
        <p className="muted">Aucun quiz ne correspond à la recherche.</p>
      )}
      <div className="quiz-grid">
        <button className="quiz-card-new" onClick={onNew}>
          <span className="plus">+</span>
          Nouveau quiz
        </button>
        {filtered.map((q) => (
          <QuizCard key={q.id} quiz={q} onEdit={onEdit} />
        ))}
      </div>
    </div>
  );
}
```

Notes sur le comportement conservé : le bouton "+ Nouveau quiz" reste toujours affiché (chargement, erreur, liste vide ou pleine), comme le bouton "➕ Nouveau quiz" de l'ancienne version. Les états chargement/erreur/vide/recherche-sans-résultat sont mutuellement exclusifs par construction (`quizzes === null` seulement avant la résolution du fetch, `error` seulement si le fetch a échoué).

- [ ] **Step 4: Vérifier manuellement (build)**

Run: `npm run build`
Expected: build des 3 apps termine sans erreur (pas d'import cassé — `@shared/themes.js` déjà utilisé ailleurs via cet alias, donc doit résoudre).

- [ ] **Step 5: Vérifier manuellement (navigateur)**

Run: `npm start`, ouvrir `http://localhost:3000/admin/`.

Checklist :
- La grille affiche une carte par fichier de `data/quizzes/` (Coachella, Culture générale, Hellfest, Festival Interceltique de Lorient, Woodstock), chacune avec un bandeau dégradé et l'initiale du titre.
- Taper dans le champ de recherche filtre les cartes en direct ; vider le champ les réaffiche toutes.
- Survoler une carte (ou `Tab` jusqu'à un de ses boutons) révèle "▶️ Jouer" / "Modifier".
- "Modifier" ouvre l'éditeur du bon quiz ; "Jouer" pointe vers `/host.html?quiz=<id>&autostart=1`.
- "+ Nouveau quiz" ouvre l'éditeur vide, comme avant.
- Couper temporairement le serveur avant le chargement (ou renommer `data/quizzes/` un instant) pour vérifier que le message d'erreur reste lisible et que "+ Nouveau quiz" reste cliquable.

- [ ] **Step 6: Vérifier le HMR en dev**

Run (en parallèle de `npm start`) : `npm run dev:admin`, ouvrir l'URL Vite donnée (proxy vers `/api`, `/css`).
Expected : modifier un texte dans `QuizCard.jsx` se répercute sans rechargement complet de la page.

- [ ] **Step 7: Commit**

```bash
git add admin-app/src/components/QuizCard.jsx admin-app/src/components/QuizListView.jsx public/css/style.css
git commit -m "feat: redesign admin quiz selection as a card grid"
```

---

## Self-Review

- **Couverture du spec** : bandeau coloré par thème (Task 2 Step 2), recherche (Task 2 Step 3), champ `theme` exposé côté API (Task 1), suppression de `.quiz-list-row` (Task 2 Step 1), pas de suppression rapide sur la carte (respecté, seules Jouer/Modifier), pas de thumbnail réelle ni de tri/date (absents du plan, conforme au "Hors scope" du spec). Tout couvert.
- **Placeholders** : aucun "TBD"/"TODO" ; chaque step contient le code complet à écrire.
- **Cohérence des types/noms** : `QuizCard({ quiz, onEdit })` utilisé de façon identique dans sa définition (Task 2 Step 2) et son usage (Task 2 Step 3) ; `quiz.theme` produit par Task 1 et consommé par Task 2 avec le même nom de champ.
