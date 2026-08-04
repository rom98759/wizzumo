# Frontend File Structure Restructure Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Split the three front-end apps (admin, host, player), currently squeezed unevenly inside `admin-app/`, into four sibling top-level directories (`admin-app/`, `host-app/`, `player-app/`, `shared/`), removing the `flattenHtml` Vite build hack in the process.

**Architecture:** Each app becomes a fully self-contained Vite root (its own `index.html`/`host.html` at its own top level, its own `vite.config.js`, its own `src/`). Code shared across apps moves to a top-level `shared/` directory, imported via a Vite alias (`@shared/...`) configured identically in all three `vite.config.js` files. No functional/game-logic change — this is a pure file-location and build-config refactor.

**Tech Stack:** Vite 5, React 18, `@vitejs/plugin-react`. No test runner or linter is configured in this project (confirmed in `CLAUDE.md`) — verification is done by running the real Vite builds and a manual browser smoke test, not by unit tests.

## Global Constraints

- No functional behavior changes — only file locations, import paths, and build config. (spec: "Comportement fonctionnel du jeu : aucun changement")
- `public/css/style.css` stays untouched in this pass. (spec: "Hors scope")
- `server/server.js` stays untouched — same static-serving behavior, same output file names (`public/host.html`, `public/index.html`, `public/admin/index.html`). (spec: "Hors scope")
- Build output (`public/host.html`, `public/index.html`, `public/admin/`, `public/assets/host/`, `public/assets/player/`) is committed to git in this repo (confirmed via `git ls-files public`) — stale hashed asset files from before a rebuild must be removed, not left orphaned.
- Use `git mv` for every file relocation so history is preserved.
- Every task's commit message follows Conventional Commits (`refactor:`, `docs:`, `chore:`) per the user's global commit convention — no `Co-Authored-By` trailer.

---

### Task 1: Move `shared/` to the repo root and wire it into `admin-app`

**Files:**
- Move: `admin-app/src/shared/` → `shared/` (git mv, whole directory)
- Modify: `admin-app/vite.config.js` (add `resolve.alias`)
- Modify: `admin-app/src/components/QuizEditor/SlideListItem.jsx`
- Modify: `admin-app/src/components/QuizEditor/SlideCanvas.jsx`
- Modify: `admin-app/src/components/QuizEditor/ThemePicker.jsx`
- Modify: `admin-app/src/hooks/useQuizEditorState.js`

**Interfaces:**
- Produces: a top-level `shared/` directory (`shared/components/*.jsx`, `shared/themes.js`, `shared/utils/*.js`) and the `@shared` alias convention, both of which Task 2 and Task 3 depend on.

- [ ] **Step 1: Move the directory**

```bash
git mv admin-app/src/shared shared
```

- [ ] **Step 2: Add the `@shared` alias to `admin-app/vite.config.js`**

Replace the full contents of `admin-app/vite.config.js` with:

```js
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

export default defineConfig({
  root: __dirname,
  plugins: [react()],
  base: '/admin/',
  resolve: {
    alias: {
      '@shared': resolve(__dirname, '../shared')
    }
  },
  build: {
    outDir: '../public/admin',
    emptyOutDir: true
  },
  server: {
    proxy: {
      '/api': 'http://localhost:3000',
      '/css': 'http://localhost:3000'
    }
  }
});
```

- [ ] **Step 3: Update the 4 admin files that import from `shared/`**

In `admin-app/src/components/QuizEditor/SlideListItem.jsx`:
```js
// before
import SlidePreview from '../../shared/components/SlidePreview.jsx';
import { THUMB_SCALE } from '../../shared/utils/slideCanvas.js';
// after
import SlidePreview from '@shared/components/SlidePreview.jsx';
import { THUMB_SCALE } from '@shared/utils/slideCanvas.js';
```

In `admin-app/src/components/QuizEditor/SlideCanvas.jsx`:
```js
// before
import { ANSWER_COLORS } from '../../shared/utils/slideCanvas.js';
// after
import { ANSWER_COLORS } from '@shared/utils/slideCanvas.js';
```

In `admin-app/src/components/QuizEditor/ThemePicker.jsx`:
```js
// before
import { THEMES } from '../../shared/themes.js';
// after
import { THEMES } from '@shared/themes.js';
```

In `admin-app/src/hooks/useQuizEditorState.js`:
```js
// before
import { DEFAULT_THEME_ID } from '../shared/themes.js';
// after
import { DEFAULT_THEME_ID } from '@shared/themes.js';
```

- [ ] **Step 4: Verify — build the admin app alone**

Run: `npx vite build --config admin-app/vite.config.js`
Expected: build succeeds (no "Could not resolve" errors), `public/admin/index.html` and `public/admin/assets/*.js` are written (old hashed files are removed automatically — `emptyOutDir: true` for this config).

Note: `admin-app/src/apps/host` and `admin-app/src/apps/player` still reference the old `../../../shared/...` path at this point and are temporarily broken — that's expected, Task 2 and Task 3 fix them. Do not try to build host or player yet.

- [ ] **Step 5: Commit**

```bash
git add shared admin-app/vite.config.js admin-app/src/components/QuizEditor/SlideListItem.jsx admin-app/src/components/QuizEditor/SlideCanvas.jsx admin-app/src/components/QuizEditor/ThemePicker.jsx admin-app/src/hooks/useQuizEditorState.js
git commit -m "refactor: move shared/ to repo root, wire admin-app via @shared alias"
```

---

### Task 2: Extract `host-app/` as an independent Vite app

**Files:**
- Move: `admin-app/src/apps/host/` → `host-app/src/` (git mv, whole directory)
- Move: `admin-app/host-app/host.html` → `host-app/host.html` (git mv)
- Remove: `admin-app/vite.host.config.js` (git rm)
- Create: `host-app/vite.config.js`
- Modify: `host-app/host.html` (script src)
- Modify: `host-app/src/screens/EndScreen.jsx`
- Modify: `host-app/src/screens/QuestionScreen.jsx`
- Modify: `host-app/src/screens/PollResultsScreen.jsx`
- Modify: `host-app/src/screens/RevealScreen.jsx`
- Modify: `host-app/src/screens/RankingScreen.jsx`
- Modify: `host-app/src/screens/LobbyScreen.jsx`
- Modify: `host-app/src/hooks/useHostGame.js`

**Interfaces:**
- Consumes: `@shared` alias convention and `shared/` directory from Task 1.
- Produces: `host-app/` as a standalone buildable Vite root — Task 4 depends on `host-app/vite.config.js` existing at this exact path for the `npm run build` / `dev:host` scripts.

- [ ] **Step 1: Move the source directory and the HTML entry point**

```bash
git mv admin-app/src/apps/host host-app-src-tmp
mkdir -p host-app
git mv host-app-src-tmp host-app/src
git mv admin-app/host-app/host.html host-app/host.html
rmdir admin-app/host-app
```

(The two-step `git mv` for `src` avoids `git mv` refusing to create `host-app/src` when `host-app/` doesn't exist yet as a git-tracked path.)

- [ ] **Step 2: Remove the old host Vite config**

```bash
git rm admin-app/vite.host.config.js
```

- [ ] **Step 3: Create `host-app/vite.config.js`**

```js
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

export default defineConfig({
  root: __dirname,
  plugins: [react()],
  base: '/',
  resolve: {
    alias: {
      '@shared': resolve(__dirname, '../shared')
    }
  },
  build: {
    outDir: '../public',
    assetsDir: 'assets/host',
    emptyOutDir: false,
    rollupOptions: {
      input: resolve(__dirname, 'host.html')
    }
  },
  server: {
    open: '/host.html',
    proxy: {
      '/api': 'http://localhost:3000',
      '/uploads': 'http://localhost:3000',
      '/css': 'http://localhost:3000',
      '/socket.io': { target: 'http://localhost:3000', ws: true }
    }
  }
});
```

No `flattenHtml` plugin — `host.html` now lives directly at this config's `root`, so Vite writes it straight to `outDir` without nesting.

- [ ] **Step 4: Update `host-app/host.html`'s script tag**

```html
<!-- before -->
<script type="module" src="../src/apps/host/main.jsx"></script>
<!-- after -->
<script type="module" src="/src/main.jsx"></script>
```

- [ ] **Step 5: Update the 7 `shared/` imports inside `host-app/src/`**

In `host-app/src/screens/EndScreen.jsx`:
```js
import Leaderboard from '@shared/components/Leaderboard.jsx';
```

In `host-app/src/screens/QuestionScreen.jsx`:
```js
import TimerBar from '@shared/components/TimerBar.jsx';
import AnswerGrid from '@shared/components/AnswerGrid.jsx';
```

In `host-app/src/screens/PollResultsScreen.jsx`:
```js
import PollResults from '@shared/components/PollResults.jsx';
```

In `host-app/src/screens/RevealScreen.jsx`:
```js
import AnswerGrid from '@shared/components/AnswerGrid.jsx';
```

In `host-app/src/screens/RankingScreen.jsx`:
```js
import Leaderboard from '@shared/components/Leaderboard.jsx';
```

In `host-app/src/screens/LobbyScreen.jsx`:
```js
import { THEMES } from '@shared/themes.js';
```

In `host-app/src/hooks/useHostGame.js`:
```js
import { createSocket } from '@shared/utils/socket.js';
import { saveSession, loadSession, clearSession } from '@shared/utils/socketSession.js';
```

(All 7 are `../../../shared/...` → `@shared/...`; no other part of these import lines changes.)

- [ ] **Step 6: Verify — build the host app alone**

```bash
rm -f public/assets/host/*.js
npx vite build --config host-app/vite.config.js
```

Expected: build succeeds, `public/host.html` is written directly at that path (not `public/host-app/host.html`), a single new hashed file exists under `public/assets/host/`. Open `public/host.html` and confirm the `<script src="...">` points at `/assets/host/<new-hash>.js`.

- [ ] **Step 7: Commit**

```bash
git add host-app admin-app/host-app public/host.html public/assets/host
git rm -r --cached admin-app/vite.host.config.js 2>/dev/null || true
git commit -m "refactor: extract host-app as an independent Vite app"
```

---

### Task 3: Extract `player-app/` as an independent Vite app

**Files:**
- Move: `admin-app/src/apps/player/` → `player-app/src/` (git mv, whole directory)
- Move: `admin-app/player-app/index.html` → `player-app/index.html` (git mv)
- Remove: `admin-app/vite.player.config.js` (git rm)
- Create: `player-app/vite.config.js`
- Modify: `player-app/index.html` (script src)
- Modify: `player-app/src/screens/EndScreen.jsx`
- Modify: `player-app/src/screens/QuestionScreen.jsx`
- Modify: `player-app/src/hooks/usePlayerGame.js`

**Interfaces:**
- Consumes: `@shared` alias convention and `shared/` directory from Task 1.
- Produces: `player-app/` as a standalone buildable Vite root — Task 4 depends on `player-app/vite.config.js` existing at this exact path.

- [ ] **Step 1: Move the source directory and the HTML entry point**

```bash
git mv admin-app/src/apps/player player-app-src-tmp
mkdir -p player-app
git mv player-app-src-tmp player-app/src
git mv admin-app/player-app/index.html player-app/index.html
rmdir admin-app/player-app
```

- [ ] **Step 2: Clean up now-empty `admin-app/src/apps/`**

```bash
rmdir admin-app/src/apps
```

- [ ] **Step 3: Remove the old player Vite config**

```bash
git rm admin-app/vite.player.config.js
```

- [ ] **Step 4: Create `player-app/vite.config.js`**

```js
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

export default defineConfig({
  root: __dirname,
  plugins: [react()],
  base: '/',
  resolve: {
    alias: {
      '@shared': resolve(__dirname, '../shared')
    }
  },
  build: {
    outDir: '../public',
    assetsDir: 'assets/player',
    emptyOutDir: false,
    rollupOptions: {
      input: resolve(__dirname, 'index.html')
    }
  },
  server: {
    open: '/index.html',
    proxy: {
      '/api': 'http://localhost:3000',
      '/uploads': 'http://localhost:3000',
      '/css': 'http://localhost:3000',
      '/socket.io': { target: 'http://localhost:3000', ws: true }
    }
  }
});
```

No `flattenHtml` plugin, same reasoning as `host-app/vite.config.js`.

- [ ] **Step 5: Update `player-app/index.html`'s script tag**

```html
<!-- before -->
<script type="module" src="../src/apps/player/main.jsx"></script>
<!-- after -->
<script type="module" src="/src/main.jsx"></script>
```

- [ ] **Step 6: Update the 5 `shared/` imports inside `player-app/src/`**

In `player-app/src/screens/EndScreen.jsx`:
```js
import Leaderboard from '@shared/components/Leaderboard.jsx';
```

In `player-app/src/screens/QuestionScreen.jsx`:
```js
import TimerBar from '@shared/components/TimerBar.jsx';
import AnswerGrid from '@shared/components/AnswerGrid.jsx';
```

In `player-app/src/hooks/usePlayerGame.js`:
```js
import { createSocket } from '@shared/utils/socket.js';
import { saveSession, loadSession, clearSession } from '@shared/utils/socketSession.js';
```

- [ ] **Step 7: Verify — build the player app alone**

```bash
rm -f public/assets/player/*.js
npx vite build --config player-app/vite.config.js
```

Expected: build succeeds, `public/index.html` is written directly at that path, a single new hashed file exists under `public/assets/player/`. Open `public/index.html` and confirm the `<script src="...">` points at `/assets/player/<new-hash>.js`.

- [ ] **Step 8: Verify `admin-app/` no longer has leftover empty dirs**

```bash
find admin-app -type d -empty
```

Expected: no output (nothing left over from Task 2/3 moves).

- [ ] **Step 9: Commit**

```bash
git add player-app admin-app public/index.html public/assets/player
git commit -m "refactor: extract player-app as an independent Vite app"
```

---

### Task 4: Update `package.json` scripts and run the full build

**Files:**
- Modify: `package.json`

**Interfaces:**
- Consumes: `host-app/vite.config.js` (Task 2), `player-app/vite.config.js` (Task 3), `admin-app/vite.config.js` (Task 1).

- [ ] **Step 1: Update the scripts block**

In `package.json`, replace:

```json
  "scripts": {
    "start": "node server/server.js",
    "build": "vite build --config admin-app/vite.config.js && vite build --config admin-app/vite.host.config.js && vite build --config admin-app/vite.player.config.js",
    "dev:admin": "vite --config admin-app/vite.config.js",
    "dev:host": "vite --config admin-app/vite.host.config.js",
    "dev:player": "vite --config admin-app/vite.player.config.js"
  },
```

with:

```json
  "scripts": {
    "start": "node server/server.js",
    "build": "vite build --config admin-app/vite.config.js && vite build --config host-app/vite.config.js && vite build --config player-app/vite.config.js",
    "dev:admin": "vite --config admin-app/vite.config.js",
    "dev:host": "vite --config host-app/vite.config.js",
    "dev:player": "vite --config player-app/vite.config.js"
  },
```

- [ ] **Step 2: Verify — run the full build from a clean asset state**

```bash
rm -f public/host.html public/index.html public/assets/host/*.js public/assets/player/*.js
rm -rf public/admin
npm run build
```

Expected: all three builds succeed in sequence, producing `public/host.html`, `public/index.html`, `public/admin/index.html`, and exactly one hashed JS file each under `public/assets/host/`, `public/assets/player/`, `public/admin/assets/`.

- [ ] **Step 3: Verify — no stray files git wasn't told about**

```bash
git status --short
```

Expected: only the build output paths (`public/host.html`, `public/index.html`, `public/admin/...`, `public/assets/...`) and `package.json` show as modified — no source files.

- [ ] **Step 4: Commit**

```bash
git add package.json public/host.html public/index.html public/admin public/assets
git commit -m "chore: point build scripts at host-app/ and player-app/"
```

---

### Task 5: Manual browser smoke test

**Files:** none (verification only).

**Interfaces:**
- Consumes: the full build from Task 4 and the running server (`npm start`).

- [ ] **Step 1: Start the server**

```bash
npm start
```

Expected console output includes the lines printing the host/join URLs (confirms `server/server.js` started on port 3000 without needing any change).

- [ ] **Step 2: Host flow**

Open `http://localhost:3000/host.html` in a browser tab. Create a room using any existing quiz from `data/quizzes/`. Confirm: lobby screen loads, QR code renders, room code is a 4-digit number.

- [ ] **Step 3: Player flow**

Open `http://localhost:3000/` in a second tab. Join with the room code from Step 2 and a nickname/avatar. Confirm the player appears in the host's lobby list.

- [ ] **Step 4: Play through one question**

Start the game from the host tab. Confirm question preview → question (timer + answer options) → reveal (with per-answer distribution) → ranking screen all render correctly on both host and player tabs, and the player's score updates.

- [ ] **Step 5: Admin flow**

Open `http://localhost:3000/admin/` in a third tab. Confirm the quiz list loads, opening a quiz shows the 3-column editor with slide thumbnails rendering (this exercises `@shared/components/SlidePreview.jsx`), and the history view loads.

- [ ] **Step 6: Stop the server**

```bash
# Ctrl+C in the terminal running npm start
```

No commit for this task — it's a verification checkpoint. If anything fails, fix the root cause in the relevant earlier task's files before continuing (do not patch around it in `server/server.js`, which is out of scope).

---

### Task 6: Update `CLAUDE.md` and `TODO.md`

**Files:**
- Modify: `CLAUDE.md`
- Modify: `TODO.md`

**Interfaces:** none (documentation only).

- [ ] **Step 1: Fix the stale "vanilla JS" description in `CLAUDE.md`**

Replace (line 7):
```
Kahoot Local — clone de Kahoot 100% hors ligne / LAN. Backend Node.js (Express + Socket.IO). Frontend : host/joueur restent en HTML/CSS/JS vanilla (pas de framework, pas de build step) ; l'admin (`/admin/`) est une SPA React buildée avec Vite (voir `admin-app/`).
```
with:
```
Kahoot Local — clone de Kahoot 100% hors ligne / LAN. Backend Node.js (Express + Socket.IO). Frontend : 3 apps React buildées avec Vite, chacune dans son propre dossier à la racine (`admin-app/`, `host-app/`, `player-app/`), avec du code partagé dans `shared/`.
```

- [ ] **Step 2: Update the `npm run build` comment**

Replace (line 14):
```
npm run build   # build la SPA admin (admin-app/) vers public/admin/ 
```
with:
```
npm run build   # build les 3 apps (admin-app/, host-app/, player-app/) vers public/
```

- [ ] **Step 3: Rewrite the Architecture section's frontend bullets**

Replace the two bullets starting with `` - `admin/` — build de la SPA React `` and `` - `admin-app/` — source de la SPA admin `` (currently the last two bullets under `public/` description and the following top-level bullet) with:

```markdown
- `public/` — statique servi par Express :
  - `host.html`, `index.html`, `admin/` — build output des 3 apps front (généré par `npm run build`, voir ci-dessous). **Ne pas éditer directement** (fichiers générés, écrasés à chaque build).

- `shared/` — code partagé par les 3 apps front (composants React : `AnswerGrid`, `Leaderboard`, `PollResults`, `SlidePreview`, `TimerBar` ; `themes.js` pour les presets de thème ; utilitaires socket `socket.js`/`socketSession.js`), importé via l'alias Vite `@shared/...` déclaré dans chaque `vite.config.js`.

- `admin-app/` — source de la SPA admin (React + Vite, buildée vers `public/admin/`) : CRUD visuel des quiz et consultation de l'historique, via l'API `/api/quizzes` et `/api/history`. Éditeur de quiz en 3 colonnes façon diaporama : `SlideList` (liste des questions réordonnable par drag-and-drop `@dnd-kit` ou boutons ▲▼, accessible clavier) / `SlideCenterPanel` (texte, média, options selon le type) / `SettingsPanel` (type, timing, points, mélange). État de l'éditeur géré par un reducer (`hooks/useQuizEditorState.js`) plutôt qu'une mutation directe d'objet. Thème du quiz choisi parmi des presets fixes (`shared/themes.js`, pas de configuration libre) — stocké dans `quiz.theme`, pas encore consommé par host/player (prévu pour une prochaine étape).

- `host-app/` — source de l'écran hôte (React + Vite, buildée vers `public/host.html` + `public/assets/host/`) : création de partie (avec QR code), lobby, déroulé question/reveal/classement, podium animé. Écrans dans `src/screens/*.jsx`, logique de connexion/reconnexion dans `src/hooks/useHostGame.js`.

- `player-app/` — source de l'écran joueur (React + Vite, buildée vers `public/index.html` + `public/assets/player/`) : rejoindre par code + pseudo + avatar, répondre, voir son score/streak. Écrans dans `src/screens/*.jsx`, logique de connexion/reconnexion dans `src/hooks/usePlayerGame.js`.
```

Read `CLAUDE.md` first to get the exact surrounding lines before editing — the bullet list nests under the `public/` entry, keep the rest of that section (`server/server.js`, `server/quizStore.js`, `server/historyStore.js`, `data/quizzes/*.json` bullets) unchanged.

- [ ] **Step 4: Check off the TODO item**

In `TODO.md`, under `## Technique / infra`, replace:
```
- [ ] **Refonte complète de l'organisation des fichiers** — la structure actuelle (`admin-app/src/apps/{host,player}`, `host-app/`, `player-app/`, `admin-app/src/shared/`, plus les anciens `public/js/*` en cours de suppression) s'est accumulée étape par étape pendant la réécriture et est un peu brouillonne. Repasser dessus pour simplifier/séparer proprement (nommage cohérent, pas de duplication de structure entre host-app/player-app/admin-app, frontière claire "app" vs "shared") avant que ça devienne du legacy difficile à toucher.
```
with:
```
- [x] Refonte complète de l'organisation des fichiers — `admin-app/`, `host-app/`, `player-app/` sont maintenant 3 dossiers frères autonomes à la racine (chacun avec son propre `index.html`/`host.html`, `vite.config.js`, `src/`), `shared/` est un 4e dossier frère importé via l'alias Vite `@shared/...`. Suppression du hack de build `flattenHtml` (le HTML de chaque app vit désormais directement à la racine de son app). Voir `docs/superpowers/specs/2026-08-04-frontend-restructure-design.md`.
```

- [ ] **Step 5: Commit**

```bash
git add CLAUDE.md TODO.md
git commit -m "docs: update CLAUDE.md and TODO.md for the new frontend layout"
```
