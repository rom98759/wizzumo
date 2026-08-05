# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Kahoot Local — clone de Kahoot 100% hors ligne / LAN. Backend Node.js (Express + Socket.IO). Frontend : 3 apps React buildées avec Vite, chacune dans son propre dossier à la racine (`admin-app/`, `host-app/`, `player-app/`), avec du code partagé dans `shared/`.

## Commands

```bash
npm install     # installe express, socket.io, qrcode, react + tooling Vite de l'admin
npm start       # lance le serveur (node server/server.js) sur le port 3000
npm run build   # build les 3 apps (admin-app/, host-app/, player-app/) vers public/ 
npm run dev:admin  # serveur Vite avec HMR pour l'admin (proxy /api et /css vers localhost:3000 — lancer `npm start` en parallèle)
```

Il n'y a ni tests, ni linter configurés dans ce projet. Les 3 apps front nécessitent `npm run build` (voir ci-dessus) — `public/` ne contient que du build output.

Pour tester manuellement après une modif : `npm start`, puis ouvrir dans des onglets/navigateurs séparés :
- `http://localhost:3000/host.html` — écran hôte
- `http://localhost:3000/admin/` — gestion des quiz + historique (SPA React)
- `http://localhost:3000/` — écran joueur

## Architecture

Toute la logique de jeu vit en mémoire côté serveur (pas de DB) ; seuls les quiz et l'historique sont persistés en JSON sur disque.

- `server/server.js` — moteur de jeu Express + Socket.IO :
  - état des parties en mémoire dans `rooms` (clé = code à 4 chiffres) : `quiz`, `orderedQuestions`, `hostSocketId`, `players` (name, avatar, score, streak, prevRank), `currentQuestionIndex`, `state` (`lobby|reading|question|reveal|content|ended`), `answers`, `currentDisplayed`, `timer`
  - cycle d'une question : `presentQuestion` → si type `content`, affichage simple sans timer ; sinon passe en `reading` (`game:questionPreview`, durée = `readTime`) puis `openAnswers` ouvre les réponses (mélangées si `shuffleAnswers`) et démarre le timer `timeLimit` avant `revealAnswer`
  - `maybeAutoReveal` : dès que tous les joueurs connectés ont répondu, la correction est déclenchée immédiatement sans attendre la fin du timer
  - scoring dans `revealAnswer` : 500 à 1000 points selon la vitesse × multiplicateur `points` (0/1/2 = aucun/simple/double) ; type `poll` = pas de score, juste une répartition des votes ; suivi du `streak` (séries de bonnes réponses) et du `scoreGap` entre les deux premiers
  - événements Socket.IO : `host:*` émis par l'hôte, `game:*` broadcastés à la room, `player:*` émis par les joueurs
  - routes HTTP : `GET /api/quizzes`, `GET/POST/PUT/DELETE /api/quizzes/:id` (CRUD complet, via `quizStore`), `GET /api/history` (via `historyStore`)
  - au démarrage d'une room, génère un QR code (lib `qrcode`) pointant vers l'IP LAN de la machine pour rejoindre depuis mobile

- `server/quizStore.js` — CRUD des quiz sur `data/quizzes/*.json` (un fichier par quiz, id = nom de fichier). `normalizeQuiz`/`normalizeQuestion` appliquent des valeurs par défaut et **restent rétro-compatibles avec l'ancien format** (`correctAnswer` (number) est converti en `correctAnswers` (array), `theme` absent devient `"classic"`) — donc pas besoin de migrer les anciens fichiers de quiz. Types de question gérés : `quiz` (2-6 réponses, simple ou multiple via `allowMultiple`), `true_false`, `poll` (pas de bonne réponse), `content` (diapo sans question, texte/média, avancée manuelle par l'hôte).

- `server/historyStore.js` — ajoute une entrée dans `data/history.json` à la fin de chaque partie (`endGame`), garde les 100 dernières. Pas de DB.

- `public/` — statique servi par Express :
  - `host.html`, `index.html`, `admin/` — build output des 3 apps front (généré par `npm run build`, voir ci-dessous). **Ne pas éditer directement** (fichiers générés, écrasés à chaque build).

- `shared/` — code partagé par les 3 apps front (composants React : `AnswerGrid`, `Leaderboard`, `PollResults`, `SlidePreview`, `TimerBar` ; `themes.js` pour les presets de thème ; utilitaires socket `socket.js`/`socketSession.js`, rendu de miniatures `slideCanvas.js`), importé via l'alias Vite `@shared/...` déclaré dans chaque `vite.config.js`.

- `admin-app/` — source de la SPA admin (React + Vite, buildée vers `public/admin/`) : CRUD visuel des quiz et consultation de l'historique, via l'API `/api/quizzes` et `/api/history`. Éditeur de quiz en 3 colonnes façon diaporama : `SlideList` (liste des questions réordonnable par drag-and-drop `@dnd-kit` ou boutons ▲▼, accessible clavier) / `SlideCenterPanel` (texte, média, options selon le type) / `SettingsPanel` (type, timing, points, mélange). État de l'éditeur géré par un reducer (`hooks/useQuizEditorState.js`) plutôt qu'une mutation directe d'objet. Thème du quiz choisi parmi des presets fixes (`shared/themes.js`, pas de configuration libre) — stocké dans `quiz.theme`, consommé par la liste de quiz de l'admin (cards colorées par thème) et par le lobby de l'hôte.

- `host-app/` — source de l'écran hôte (React + Vite, buildée vers `public/host.html` + `public/assets/host/`) : création de partie (avec QR code), lobby, déroulé question/reveal/classement, podium animé. Écrans dans `src/screens/*.jsx`, logique de connexion/reconnexion dans `src/hooks/useHostGame.js`.

- `player-app/` — source de l'écran joueur (React + Vite, buildée vers `public/index.html` + `public/assets/player/`) : rejoindre par code + pseudo + avatar, répondre, voir son score/streak. Écrans dans `src/screens/*.jsx`, logique de connexion/reconnexion dans `src/hooks/usePlayerGame.js`.

- `data/quizzes/*.json` — un fichier par quiz. Format (nouveau) :
  ```json
  {
    "id": "mon-quiz",
    "title": "Mon quiz perso",
    "shuffleQuestions": false,
    "theme": "classic",
    "questions": [
      {
        "type": "quiz",
        "question": "Ma question ?",
        "options": ["A", "B", "C", "D"],
        "correctAnswers": [0],
        "allowMultiple": false,
        "timeLimit": 15,
        "readTime": 3,
        "points": 1,
        "shuffleAnswers": true
      }
    ]
  }
  ```
  Éditer via l'admin (rechargement auto) ou à la main dans `data/quizzes/` (redémarrer le serveur dans ce cas — `quizStore` relit le disque à chaque requête, pas de cache, donc en pratique un redémarrage n'est même pas nécessaire).

### Flux de partie

1. Hôte : `host:createRoom` → room créée (code à 4 chiffres) + QR code de connexion généré.
2. Joueurs : `player:join` avec code + pseudo + avatar (rejeté si room inexistante ou `state !== 'lobby'`).
3. Hôte : `host:startGame` → ordre des questions mélangé si `shuffleQuestions`, puis `presentQuestion` pour chaque question :
   - type `content` → affichage libre, l'hôte avance manuellement (`host:nextQuestion`)
   - autres types → `reading` (question seule) puis `question` (réponses ouvertes, timer) → `revealAnswer` (auto à l'expiration du timer, à `host:skipTimer`, ou dès que tout le monde a répondu)
4. `host:nextQuestion` avance ou déclenche `endGame` (podium + entrée dans l'historique) si la dernière question est passée.
5. Déconnexion de l'hôte → room détruite, `game:hostLeft` envoyé aux joueurs restants.

Tout l'état de partie vit en mémoire du process Node — un redémarrage serveur efface toutes les parties en cours (mais pas les quiz ni l'historique, qui sont sur disque).
