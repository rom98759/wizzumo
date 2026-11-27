# CLAUDE.md

## But et statut
Kahoot Local : alternative libre et gratuite à Kahoot, auto-hébergeable (Docker local, puis VPS).
Écran principal sur TV, joueurs sur téléphone/tablette/PC, solo ou en équipes ; animateur au
clavier/souris ou via une télécommande téléphone (`/host/remote`). UI en français uniquement.
Statut : refonte complète en cours sur la branche `rewrite`.
- Plan 1 (fait) : serveur TypeScript — moteur, stockage, API HTTP, temps réel, simulation.
- Plan 2 : app web unique (Vite) TV/joueur/télécommande/admin, design via `/directions` → `DESIGN.md`,
  Docker, `TRUST_PROXY`. Les anciennes apps `admin-app/ host-app/ player-app/` et `shared/components`
  seront remplacées.
- Plan 3 : serveur MCP de génération de quiz, préparation publication.

## Architecture
Aucune DB : parties en mémoire, quiz et historique en JSON dans `DATA_DIR` (défaut `data/`, ignoré par git).
- `shared/` (importé par serveur et futur front) : `quiz.ts` (types de questions : quiz, true_false,
  poll, content, slider, open, order ; `Answer`), `validation.ts` (`validateQuiz`, seule porte
  d'entrée des données de quiz), `scoring.ts`, `text.ts` (normalisation des réponses libres),
  `themes.ts` (presets fixes), `protocol.ts` (vues `HostView`/`PlayerView`, événements socket
  `ClientToServer`/`ServerToClient`, `Ack`).
- `server/engine/` : moteur pur, sans I/O. `Game` (une partie) avec `Clock` injectée ; phases
  `lobby → reading → answering → reveal → leaderboard|content → … → podium`. Chaque changement
  passe par `notify(scope)` ; les vues sont construites par destinataire (`hostView()`,
  `playerView(id)`, `views.ts`) et mémoïsées jusqu'au `notify` suivant. Le joueur ne reçoit jamais
  les réponses des autres. `teams.ts`, `facts.ts` (petites phrases drôles au reveal, trophées du
  podium), `names.ts` (assainissement pseudo/avatar/couleur).
- `server/store/` : `quizStore` (un fichier par quiz, revalidé à chaque lecture, écriture atomique),
  `historyStore` (100 dernières parties), `seed.ts` (copie `examples/*.json` au premier démarrage).
- `server/http/` : `app.ts` (API REST quiz/import/export/médias/historique, login, SPA fallback),
  `auth.ts` (mot de passe admin optionnel, cookie HMAC), `rateLimit.ts`, `joinUrl.ts` (lien
  joueurs : `PUBLIC_URL` > origine non locale > IP LAN > localhost).
- `server/net/` : `rooms.ts` (code à 6 chiffres, copie figée du quiz), `sockets.ts` (rôles
  contrôleur/joueur, diffusion coalescée par microtâche, reprise de session par token, ping RTT
  pour compenser la latence, salle fermée 25 s après le départ du dernier contrôleur ou 6 h
  d'inactivité, codes erronés limités par IP, historique écrit au podium).
- `server/createServer.ts` assemble tout ; `server/index.ts` = point d'entrée (config env, seed,
  arrêt propre SIGINT/SIGTERM).
- Variables d'env : `PORT`, `DATA_DIR`, `WEB_DIR`, `ADMIN_PASSWORD`, `SESSION_SECRET`, `PUBLIC_URL`,
  `TRUST_PROXY` (nombre de proxys de confiance devant le serveur, défaut 0 ; 1 derrière Nginx Proxy Manager).

## Commandes
Node 24 obligatoire (via nvm : `nvm use 24`).
```bash
npm install
npm test             # node --test : moteur, stores, API, sockets, simulation 100 bots (~5 s)
npm run check        # tsc --noEmit
npm start            # serveur :3000 (affiche les URLs animateur/admin/joueurs)
npm run sim -- --players 200 [--teams] [--delay 0-1000]
npm run build        # front Vite → public/
npm run size         # budget du bundle joueur (≤ 100 KB gzip), après build
npm run e2e          # vraie partie : serveur + Chrome headless TV/téléphone + bots, captures dans e2e-shots/
```

## Conventions
- TypeScript exécuté nativement par Node : syntaxe effaçable uniquement (pas d'`enum`, pas de
  `namespace`, pas de paramètres de constructeur `private x`), imports avec extension `.ts`.
- Moteur testé avec `tests/helpers/fakeClock.ts` ; quiz de test via `tests/helpers/quizzes.ts`
  (passe par le vrai validateur).
- Toute donnée de quiz passe par `validateQuiz` ; toute entrée socket est traitée comme hostile
  (payload non-objet, champs manquants → ack `{ok:false,error}`).
- Thèmes : presets de `shared/themes.ts` uniquement.

## Pièges
- Un redémarrage serveur efface les parties en cours (pas les quiz ni l'historique).
- `qrcode` est typé par `server/types/qrcode.d.ts` (pas de `@types/qrcode`).
- Les anciens dossiers front et `public/` (build) ne correspondent plus au serveur : l'interface
  web n'existe pas encore sur `rewrite` (plan 2).
- Tests réseau : les clients doivent répondre au `ping` (`ack(true)`), sinon le RTT reste à 0.
