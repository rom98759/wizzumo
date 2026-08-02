# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Kahoot Local — clone de Kahoot 100% hors ligne / LAN. Backend Node.js (Express + Socket.IO), frontend HTML/CSS/JS vanilla, pas de framework front, pas de build step.

## Commands

```bash
npm install     # installe express, socket.io, qrcode
npm start       # lance le serveur (node server/server.js) sur le port 3000
```

Il n'y a ni tests, ni linter, ni étape de build configurés dans ce projet.

Pour tester manuellement après une modif : `npm start`, puis ouvrir dans des onglets/navigateurs séparés :
- `http://localhost:3000/host.html` — écran hôte
- `http://localhost:3000/admin.html` — gestion des quiz + historique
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

- `server/quizStore.js` — CRUD des quiz sur `data/quizzes/*.json` (un fichier par quiz, id = nom de fichier). `normalizeQuiz`/`normalizeQuestion` appliquent des valeurs par défaut et **restent rétro-compatibles avec l'ancien format** (`correctAnswer` (number) est converti en `correctAnswers` (array)) — donc pas besoin de migrer les anciens fichiers de quiz. Types de question gérés : `quiz` (2-6 réponses, simple ou multiple via `allowMultiple`), `true_false`, `poll` (pas de bonne réponse), `content` (diapo sans question, texte/média, avancée manuelle par l'hôte).

- `server/historyStore.js` — ajoute une entrée dans `data/history.json` à la fin de chaque partie (`endGame`), garde les 100 dernières. Pas de DB.

- `public/` — statique servi par Express, trois pages autonomes partageant le pattern `screens{}` / `showScreen(name)` et un `startTimerBar(seconds)` pour l'animation du timer :
  - `host.html` + `js/host.js` — création de partie (avec QR code), lobby, déroulé question/reveal, podium animé 3-2-1
  - `index.html` + `js/player.js` — rejoindre par code + pseudo + avatar (emoji), répondre, voir son score/streak
  - `admin.html` + `js/admin.js` — CRUD visuel des quiz (tous types de questions, points, temps de lecture/réponse, mélange) et consultation de l'historique des parties, via l'API `/api/quizzes` et `/api/history`

- `data/quizzes/*.json` — un fichier par quiz. Format (nouveau) :
  ```json
  {
    "id": "mon-quiz",
    "title": "Mon quiz perso",
    "shuffleQuestions": false,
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
