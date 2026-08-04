# Refonte de l'organisation des fichiers front (admin/host/player)

## Contexte

Trois apps React (admin, host, player) sont buildées séparément par Vite mais
vivent toutes actuellement sous `admin-app/` :

- `admin-app/src/App.jsx` etc. — l'app admin elle-même, à la racine de `src/`
- `admin-app/src/apps/host/` et `admin-app/src/apps/player/` — code source host/player
- `admin-app/host-app/host.html` et `admin-app/player-app/index.html` — points d'entrée HTML de host/player, dans des sous-dossiers séparés du code qu'ils chargent
- `admin-app/src/shared/` — composants/utilitaires partagés par les 3 apps

Cette organisation s'est accumulée pendant la réécriture React (voir `TODO.md`,
section Technique/infra) et pose deux problèmes concrets :

1. **Hack de build** : parce que le HTML de host/player est nesté dans un
   sous-dossier de `admin-app/` alors que `root` du serveur Vite est
   `admin-app/` (nécessaire pour que l'import `../src/apps/host/main.jsx`
   résolve), le build Vite sort le HTML dans `public/host-app/host.html` /
   `public/player-app/index.html` au lieu de `public/host.html` /
   `public/index.html`. Un plugin `flattenHtml` (dupliqué dans
   `vite.host.config.js` et `vite.player.config.js`, ~15 lignes de commentaire
   chacun) renomme le fichier après coup pour compenser.
2. **Frontière floue** : `admin-app` héberge 3 apps sans que son nom ou sa
   structure interne ne le reflète (l'admin est à la racine de `src/`, host et
   player sont dans `src/apps/`, asymétrie sans raison fonctionnelle). `shared/`
   est enterré sous une des 3 apps alors qu'il sert aux 3.

Le but est de repartir sur une structure où chaque app est autonome et où le
partagé est visiblement partagé — avant que la structure actuelle ne devienne
difficile à toucher sans casser un des 3 builds.

## Architecture cible

Quatre dossiers frères à la racine du repo, au même niveau que `server/` et
`public/` :

```
kahoot-local/
├── server/                    (inchangé)
├── public/                    (uniquement le build output — inchangé)
├── admin-app/
│   ├── index.html
│   ├── vite.config.js
│   └── src/
│       ├── main.jsx, App.jsx, api.js
│       ├── components/        (QuizEditor/, HistoryView.jsx, QuizListView.jsx, Toast.jsx)
│       ├── hooks/              (useQuizEditorState.js)
│       └── utils/              (emptyQuestion.js, fieldVisibility.js, lastSlideIndex.js, typeChangeMerge.js, validation.js)
├── host-app/
│   ├── host.html
│   ├── vite.config.js
│   └── src/
│       ├── main.jsx, App.jsx
│       ├── hooks/useHostGame.js
│       └── screens/*.jsx
├── player-app/
│   ├── index.html
│   ├── vite.config.js
│   └── src/
│       ├── main.jsx, App.jsx
│       ├── hooks/usePlayerGame.js
│       └── screens/*.jsx
└── shared/
    ├── components/  (AnswerGrid.jsx, Leaderboard.jsx, PollResults.jsx, SlidePreview.jsx, TimerBar.jsx)
    ├── themes.js
    └── utils/  (slideCanvas.js, socket.js, socketSession.js)
```

`admin-app/` garde son nom et son rôle (build → `public/admin/`), mais ne
contient plus que l'app admin. `host-app/` et `player-app/` deviennent des
dossiers autonomes, chacun avec son HTML à sa propre racine — plus de nesting
HTML/code désaligné, donc plus besoin du plugin `flattenHtml`.

## Détails de migration

### Déplacements de fichiers

- `admin-app/src/apps/host/*` → `host-app/src/*`
- `admin-app/src/apps/player/*` → `player-app/src/*`
- `admin-app/host-app/host.html` → `host-app/host.html`
- `admin-app/player-app/index.html` → `player-app/index.html`
- `admin-app/src/shared/*` → `shared/*`
- Suppression des dossiers désormais vides : `admin-app/src/apps/`,
  `admin-app/host-app/`, `admin-app/player-app/`
- `admin-app/src/{App.jsx,api.js,main.jsx,components/,hooks/,utils/}` restent
  en place (déjà au bon niveau)

### Imports partagés → alias `@shared`

Les 14 imports relatifs vers `shared/` (7 dans host, 5 dans player, 5 dans
admin — cf. liste ci-dessous) sont réécrits en `@shared/...` :

```
admin-app/src/components/QuizEditor/SlideListItem.jsx  → @shared/components/SlidePreview.jsx, @shared/utils/slideCanvas.js
admin-app/src/components/QuizEditor/SlideCanvas.jsx    → @shared/utils/slideCanvas.js
admin-app/src/components/QuizEditor/ThemePicker.jsx    → @shared/themes.js
admin-app/src/hooks/useQuizEditorState.js               → @shared/themes.js
host-app/src/screens/EndScreen.jsx                       → @shared/components/Leaderboard.jsx
host-app/src/screens/QuestionScreen.jsx                  → @shared/components/TimerBar.jsx, @shared/components/AnswerGrid.jsx
host-app/src/screens/PollResultsScreen.jsx                → @shared/components/PollResults.jsx
host-app/src/screens/RevealScreen.jsx                     → @shared/components/AnswerGrid.jsx
host-app/src/screens/RankingScreen.jsx                    → @shared/components/Leaderboard.jsx
host-app/src/screens/LobbyScreen.jsx                       → @shared/themes.js
host-app/src/hooks/useHostGame.js                          → @shared/utils/socket.js, @shared/utils/socketSession.js
player-app/src/screens/EndScreen.jsx                       → @shared/components/Leaderboard.jsx
player-app/src/screens/QuestionScreen.jsx                   → @shared/components/TimerBar.jsx, @shared/components/AnswerGrid.jsx
player-app/src/hooks/usePlayerGame.js                        → @shared/utils/socket.js, @shared/utils/socketSession.js
```

Chacun des 3 `vite.config.js` déclare :

```js
resolve: {
  alias: { '@shared': path.resolve(__dirname, '../shared') }
}
```

### Config Vite

- `admin-app/vite.config.js` : inchangé à part l'ajout de l'alias `@shared`.
- `host-app/vite.config.js` (remplace `admin-app/vite.host.config.js`) :
  `root: __dirname`, `base: '/'`, `build.outDir: '../public'`,
  `build.assetsDir: 'assets/host'`, `rollupOptions.input:
  resolve(__dirname, 'host.html')` (fichier directement à la racine, plus de
  sous-dossier). **Suppression du plugin `flattenHtml`** — devenu inutile.
  Proxy dev serveur (`/api`, `/uploads`, `/css`, `/socket.io`) inchangé.
- `player-app/vite.config.js` (remplace `admin-app/vite.player.config.js`) :
  même schéma que `host-app`, `build.assetsDir: 'assets/player'`.
- `host.html` / `index.html` (host/player) : le `<script>` pointe vers
  `/src/main.jsx` (même convention que `admin-app/index.html` aujourd'hui) au
  lieu de `../src/apps/host/main.jsx`.

### `package.json`

```json
"scripts": {
  "build": "vite build --config admin-app/vite.config.js && vite build --config host-app/vite.config.js && vite build --config player-app/vite.config.js",
  "dev:admin": "vite --config admin-app/vite.config.js",
  "dev:host": "vite --config host-app/vite.config.js",
  "dev:player": "vite --config player-app/vite.config.js"
}
```

### Hors scope

- `public/css/style.css` (752 lignes, partagé par les 3 apps) : **inchangé**
  dans cette passe. Un découpage par app est un chantier distinct avec un
  risque de régression visuelle réel — à traiter séparément si besoin.
- `server/server.js` : aucun changement (sert toujours `public/` en statique,
  noms de fichiers de sortie identiques).
- Comportement fonctionnel du jeu : aucun changement, uniquement de
  l'emplacement de fichiers et des chemins d'import/build.

### Documentation à mettre à jour

- `CLAUDE.md` : section Architecture (chemins `admin-app/src/apps/{host,player}`,
  `admin-app/src/shared/` → nouveaux chemins), et la ligne `npm run build`/
  `npm run dev:admin` si le libellé des chemins y est mentionné.
- `TODO.md` : cocher l'item "Refonte complète de l'organisation des fichiers"
  (section Technique / infra) avec une note sur la structure obtenue.

## Vérification

1. `npm run build` doit terminer sans erreur et produire exactement
   `public/host.html`, `public/index.html`, `public/admin/index.html` +
   assets dans `public/assets/host/`, `public/assets/player/`,
   `public/admin/assets/` (mêmes emplacements qu'avant, contenu re-hashé).
2. `npm start`, puis test manuel en navigateur : créer une partie côté host
   (`/host.html`), rejoindre côté player (`/`), dérouler au moins une
   question (lecture → réponse → reveal → classement), et vérifier que
   l'admin (`/admin/`) charge, liste les quiz et que l'éditeur de slide
   affiche bien les previews (dépendent de `@shared/components/SlidePreview`).
3. `git status` propre après build (aucun fichier de `public/` modifié de
   façon inattendue en dehors du contenu buildé).

## Risques

- Oubli d'un import relatif vers `shared/` non converti → erreur de build
  Vite explicite (module introuvable), donc détecté immédiatement à l'étape 1
  de vérification.
- `assetsDir` mal configuré → assets host/player mélangés ou mal référencés
  dans le HTML généré ; vérifiable en inspectant le contenu de
  `public/host.html`/`public/index.html` après build (chemins `/assets/host/...`
  vs `/assets/player/...`).
