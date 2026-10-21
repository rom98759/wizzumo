# CLAUDE.md

## But et statut
Kahoot Local : clone de Kahoot 100 % hors ligne / LAN. Backend Node (Express + Socket.IO), 3 apps
React/Vite (`admin-app/`, `host-app/`, `player-app/`) + code partagé `shared/`.
Statut : abandonné de fait (dernier commit 2026-08-05, repo à jour avec origin/main). Perso.
Backlog : `TODO.md`.

## Architecture
État des parties en mémoire (aucune DB) ; seuls quiz et historique sont persistés en JSON.
- `server/server.js` : moteur de jeu. `rooms` (code à 4 chiffres) ; états
  `lobby|reading|question|reveal|content|ended`. Cycle : `presentQuestion` -> `reading`
  (`readTime`) -> `openAnswers` (timer `timeLimit`) -> `revealAnswer` ; `maybeAutoReveal` dès que
  tous les joueurs ont répondu. Score 500–1000 selon la vitesse x `points` (0/1/2) ; `poll` sans
  score. Événements : `host:*`, `game:*` (broadcast), `player:*`. QR code vers l'IP LAN.
- `server/quizStore.js` : CRUD `data/quizzes/*.json` (id = nom de fichier, relu à chaque requête,
  rétro-compatible : `correctAnswer` -> `correctAnswers`, `theme` par défaut `classic`).
  Types : `quiz`, `true_false`, `poll`, `content`.
- `server/historyStore.js` : `data/history.json`, 100 dernières parties.
- API : `GET /api/quizzes`, `GET|POST|PUT|DELETE /api/quizzes/:id`, `GET /api/history`.
- `shared/` : composants React, `themes.js` (presets fixes, alias Vite `@shared/...`), sockets.
- `public/` : build output (`host.html`, `index.html`, `admin/`), ne jamais éditer à la main.
- Hôte/joueur : reconnexion par token `sessionStorage` + grace period serveur (25 s) ; l'hôte
  qui part détruit la room (`game:hostLeft`).

## Commandes
```bash
npm install
npm run build        # build des 3 apps vers public/ (obligatoire après toute modif front)
npm start            # serveur sur le port 3000
npm run dev:admin    # Vite HMR admin (proxy vers :3000, lancer npm start en parallèle)
```
`dev:host` et `dev:player` existent aussi. Pas de tests ni de linter. Pages : `/` (joueur),
`/host.html`, `/admin/`.

## Conventions
- Pas de DB, pas de framework d'état serveur : tout dans `rooms`.
- Thème de quiz : presets de `shared/themes.js` uniquement (pas de configuration libre).

## Pièges
- Un redémarrage serveur efface les parties en cours (pas quiz ni historique).
- `data/quizzes/*.json` sont suivis par git : modifier un quiz via l'admin crée un diff.
- Le thème est stocké et affiché en badge mais ne recolore pas l'écran de jeu (voir TODO).
