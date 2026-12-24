# CLAUDE.md

## But et statut
Wizzumo (anciennement « Kahoot Local », renommé le 2026-12-06 : Kahoot est une marque déposée ; dossiers local et VPS : `wizzumo`) : jeu de quiz libre et gratuit façon Kahoot, auto-hébergeable (Docker local, puis VPS).
Écran principal sur TV, joueurs sur téléphone/tablette/PC, solo ou en équipes ; animateur au
clavier/souris ou via une télécommande téléphone (`/admin` → « Parties en cours » → `/host/remote`). UI en français uniquement.
Statut : refonte plans 1 et 2 fusionnée dans `main` (2026-11-28), premier jalon jouable.
- Plan 1 (fait) : serveur TypeScript — moteur, stockage, API HTTP, temps réel, simulation.
- Plan 2 (fait) : app web unique `web/` (TV, joueur, télécommande), 5 thèmes, Docker, `TRUST_PROXY`, e2e.
- Plan 3a (fait) : éditeur `/admin` (liste, import/export, éditeur diaporama, autosave + brouillons locaux,
  images, historique). Plan 3b (fait) : serveur MCP `mcp/`. Reste : préparation publication.
  L'ancien front (JSX) a été supprimé ; `shared/questionTypes/*.ts` = validateur par type (utilisé par `validation.ts`).

## Architecture
Aucune DB : parties en mémoire, quiz et historique en JSON dans `DATA_DIR` (défaut `data/`, ignoré par git).
- `shared/` (importé par serveur et futur front) : `quiz.ts` (types de questions : quiz, true_false,
  poll, content, slider, open, order, word_cloud, scale, pin, brainstorm ; `Answer` ; `isOpinionType` = sondage / nuage / échelle / remue-méninges, sans points ni classement), `validation.ts` (`validateQuiz`, seule porte
  d'entrée des données de quiz), `scoring.ts`, `text.ts` (normalisation des réponses libres),
  `themes.ts` (presets fixes), `protocol.ts` (vues `HostView`/`PlayerView`, événements socket
  `ClientToServer`/`ServerToClient`, `Ack`).
- `server/engine/` : moteur pur, sans I/O. `Game` (une partie) avec `Clock` injectée ; phases
  `lobby → reading → answering → reveal → leaderboard|content → … → podium`. Chaque changement
  passe par `notify(scope)` ; les vues sont construites par destinataire (`hostView()`,
  `playerView(id)`, `views.ts`) et mémoïsées jusqu'au `notify` suivant. Le joueur ne reçoit jamais
  les réponses des autres (seule exception : `lines.ts`, sa petite phrase de résultat, peut nommer le joueur juste plus lent que lui). `teams.ts`, `facts.ts` (petites phrases drôles au reveal, trophées du
  podium), `names.ts` (assainissement pseudo/avatar/couleur).
- `server/store/` : `quizStore` (un fichier par quiz, revalidé à chaque lecture, écriture atomique),
  `historyStore` (100 dernières parties ; résultats complets de chaque partie dans `history/<id>.json` = `ArchivedResults` (`buildArchive` : grille + réponses de chaque question), `details: true` dans la liste, `GET /api/history/:id/results` (admin) ; les parties d'avant n'ont que le classement ; page `/admin/history/<id>` = `admin/PlayedGame.tsx` (tableau des scores = classement + cases, suivre un joueur, sommaire collé, réponses regroupées par réponse donnée, avis en barres ; logique pure `admin/played.ts`)), `seed.ts` (copie `examples/*.json` au premier démarrage).
- `server/http/` : `app.ts` (API REST quiz/import/export/médias/historique, login, SPA fallback),
  `auth.ts` (mot de passe admin optionnel, cookie HMAC), `rateLimit.ts`, `joinUrl.ts` (lien
  joueurs : `PUBLIC_URL` > origine non locale > IP LAN > localhost).
- `server/net/` : `rooms.ts` (code à 6 chiffres, copie figée du quiz), `sockets.ts` (rôles
  contrôleur/joueur, diffusion coalescée par microtâche, reprise de session par token, ping RTT
  pour compenser la latence, salle fermée 25 s après le départ du dernier contrôleur ou 6 h
  d'inactivité, codes erronés limités par téléphone (6/min) et par IP (20/min), historique écrit au podium).
- `web/` (React 18 + Vite, build → `public/`) : une SPA, routes `/` joueur, `/host` TV, `/host/remote`
  télécommande (token dans le hash, effacé après lecture), `/admin` éditeur, `/host?quiz=<id>` lance un quiz. `net/` (client socket, `useRoom`, sessions en
  `sessionStorage`), `player/`, `host/` (`Stage` aiguille les écrans de `host/screens/`), `remote/`,
  `admin/` (éditeur façon Google Slides : à droite un rail d'outils (`SideRail`) et un seul panneau (`SidePanel`, largeur 280–480 px, état en `localStorage`, logique pure `sidePanel.ts`) : Propriétés (`SettingsPanel`, type par `TypePicker` = grille de vignettes `TypeGlyph`, aussi derrière « + Diapo »), Thèmes (`ThemePanel` : la diapo courante dans chaque thème), Problèmes, Aide ; `canvas/TvSlide.tsx` = la vraie diapo TV, classes de
  `host/screens/screens.module.css`, textes tapés sur place, posée à 1280×720 puis réduite par `canvas/Scaled.tsx` ;
  mêmes composants en lecture seule pour les vignettes ; `canvas/PhoneSlide.tsx` = composants du joueur ;
  `editor.ts` = modèle pur + reducer, `Preview.tsx` + `preview.ts` = bouton « Aperçu » : les vrais écrans TV (question puis correction) construits depuis le brouillon, sans partie, flèches/espace pour avancer, `autosave.ts` = sauvegarde sans chevauchement + brouillons
  `localStorage`, erreurs en direct via `validateQuiz` affichées une fois le champ touché ; `name` des champs
  = chemin du validateur),
  `audio/` (morceaux CC0 listés dans `shared/music.ts`, fichiers dans `web/public/music/` ; le moteur choisit le morceau (`music: {on, track}`, ordre mélangé par partie, `host:music:skip {from}` ignoré si ce n'est plus le morceau en cours) pour que TV et télécommande soient d'accord ; règle `musicPlays` : coupée si musique off, TV muette ou diapo avec vidéo/son/YouTube ; lecture `useMusic.ts` avec fondus, demande le suivant à la fin d'un morceau ; plus aucun bip), `i18n/fr.ts`
  (tous les textes ; `factLine` a 2–3 variantes par situation), `ui/` (tokens, `themes/<id>.css` chargés à
  la demande par `useTheme`). Logique pure dans des `.ts` testés par `tests/web/`.
- `server/createServer.ts` assemble tout ; `server/index.ts` = point d'entrée (config env, seed,
  arrêt propre SIGINT/SIGTERM).
- `mcp/` : package séparé (SDK MCP officiel), serveur stdio qui appelle l'API HTTP (`api.ts`, login auto par
  cookie) ; `tools.ts` = 5 outils purs testés par `tests/mcp/` contre la vraie app ; `guide.ts` = format des
  quiz construit depuis `LIMITS`/`THEME_IDS` ; env `WIZZUMO_URL`, `WIZZUMO_PASSWORD_FILE`/`WIZZUMO_PASSWORD`.
- Variables d'env : `PORT`, `DATA_DIR`, `WEB_DIR`, `ADMIN_PASSWORD`, `SESSION_SECRET`, `PUBLIC_URL`,
  `TRUST_PROXY` (nombre de proxys de confiance devant le serveur, défaut 0 ; 1 derrière Nginx Proxy Manager).

## Commandes
Node 24 obligatoire (via nvm : `nvm use 24`).
```bash
npm install
npm test             # node --test : moteur, stores, API, sockets, simulation 100 bots (~5 s)
npm run check        # tsc --noEmit
npm start            # serveur :3000 (affiche les URLs animateur/quiz/joueurs)
npm run sim -- --players 200 [--teams] [--delay 0-1000]
npm run sim -- --url http://localhost:3000 --quiz <id> --players 200 --delay 200-3000   # vrai quiz sur un serveur lancé (sans mot de passe admin), en temps réel ; la partie va dans l'historique
npm run build        # front Vite → public/
npm run size         # budget du bundle joueur (≤ 100 KB gzip), après build
npm run dev:web      # Vite avec proxy vers le serveur :3000
docker compose up -d --build   # image node:24-slim, données dans ./data, healthcheck /api/session
cd mcp && npm install  # serveur MCP (stdio) ; npm run check dans mcp/ pour ses types
npm run e2e          # vraie partie : serveur + Chrome headless TV/téléphone + bots, captures dans e2e-shots/
```

## Conventions
- TypeScript exécuté nativement par Node : syntaxe effaçable uniquement (pas d'`enum`, pas de
  `namespace`, pas de paramètres de constructeur `private x`), imports avec extension `.ts`.
- Moteur testé avec `tests/helpers/fakeClock.ts` ; quiz de test via `tests/helpers/quizzes.ts`
  (passe par le vrai validateur).
- Toute donnée de quiz passe par `validateQuiz` ; toute entrée socket est traitée comme hostile
  (payload non-objet, champs manquants → ack `{ok:false,error}`).
- Thèmes : presets de `shared/themes.ts` uniquement ; un thème = `web/src/ui/themes/<id>.css` qui redéfinit
  tous les tokens couleur + `--font-display` ; `tests/web/themes.test.ts` vérifie les contrastes.
  16 thèmes ; défaut `classique` (anciens ids redirigés par `LEGACY` dans `shared/themes.ts`). Kit de tuiles : `ui/themes/kit.css` (plein, galet, bloc, encre,
  cadre, étiquette, ruban, goutte, pixel ; la bonne réponse perd sa découpe pour garder son anneau vert), choisi par thème et par palette (tous les thèmes, obligatoire) dans `ui/themeLook.ts` (`themeAttrs` → `data-theme`, `data-dark`, `data-kit` sur `<body>` ou l'aperçu) ;
  les tuiles portent `data-tile` (`tv` / `pad`) + `tileVars(i)` (variables seulement) et lisent `--tile-fill/-ink/-mark/-depth/-clip`, `--shape-ink`.
  Clair/sombre en jeu = `dark` du quiz (éditeur : panneau Thèmes), bloc `[data-theme="x"][data-dark]` ; un thème du kit doit avoir les deux palettes.
  Police du thème aussi dans les tuiles (`--font-tile`, `--tile-scale` pour une police étroite, `--display-case`, `--display-stretch`).
  Polices : `@import '@fontsource-variable/<nom>'` (pas `/index.css` : exports) ; Vite n'incorpore jamais une police (CSP `font-src 'self'`). Décor possible par thème :
  `--page-image` / `--page-size` / `--page-position` / `--page-repeat` (une liste, couche par couche : guirlandes, fanions, coins, petits objets collés,
  images dans `web/src/ui/themes/decor/`, tailles en px × `--decor-zoom`, posé par `HostApp` selon le zoom TV), un bandeau plus discret sous 700 px (`@media`),
  tuiles de réponse en objets (`--tile-radius`, `--tile-image` posé par la classe des vraies tuiles seulement, `--tile-end` = place gardée à droite du texte),
  `--ch-fix` quand la police est étroite (largeur du titre en `ch`). `ansVars` ne pose que `backgroundColor` (sinon il effacerait le décor des tuiles).
  Garder les coins bas (au-dessus de la barre de l'animateur) et haut-droite pour de petits objets, jamais sur le texte.
- Front : CSS Modules + tokens (`web/src/ui/tokens.css`), aucune valeur en dur ; textes uniquement dans
  `i18n/fr.ts` ; décisions de design dans `DESIGN.md`.

## Pièges
- Un redémarrage serveur efface les parties en cours (pas les quiz ni l'historique).
- `qrcode` est typé par `server/types/qrcode.d.ts` (pas de `@types/qrcode`).
- `npm run check` fait deux passes : la passe serveur/tests n'a pas les types DOM, donc un `.ts` de `web/`
  importé par un test ne doit pas toucher au DOM (cf. `audio/music.ts` vs `useMusic.ts`, `host/reveal.ts`).
- `ansVars(i)` pose `background`/`color` en style ; pour peindre seulement une partie, `ansColorVars(i)`.
- Docker : le QR des joueurs est « à vérifier » dans un conteneur → `PUBLIC_URL` ou correction dans la salle
  d'attente. Sur le VPS : `HOST_BIND=127.0.0.1` (Docker contourne ufw).
- Clair/sombre : `data-mode` sur `<html>` (script de démarrage dans `web/index.html`, puis `ui/useMode.ts`) ;
  le thème de jeu va sur `<body>` (`useTheme`) ou sur un conteneur `data-theme` (aperçus de l'éditeur).
- Télécommande : plus de QR sur la TV ; `GET /api/rooms` (admin) donne le lien `remotePath` de chaque partie.
  Les télécommandes sont aussi dans le salon `remote:<code>` et reçoivent `game.remoteView()` (= vue TV + `live`,
  votes en direct, + `roster` : juste/faux de chaque joueur pendant les réponses) ; la TV ne reçoit jamais `live`. TV sans partie : `screen:wait` → petit nom (onglet quitté → déconnexion immédiate ; les noms des onglets de ce navigateur sont dans `localStorage` via `host/localScreens.ts` et ne sont pas proposés dans « Jouer », où « Lancer la partie » = cet appareil et les autres TV = petits liens) ; le téléphone lance via
  `POST /api/screens/:label/launch` (sockets ↔ HTTP reliés par `screens` dans `createServer.ts`).
- Quitter (joueur) : « Quitter » dans le pied du téléphone (`player/leave.ts` = contexte, absent pendant le choix d'une réponse et au podium) → `player:leave` : en salle d'attente la place est libérée, ensuite le joueur garde ses points (affiché déconnecté). Reprise de session refusée → message `t.join.resumeFailed` sur l'écran d'entrée. Reprendre sa place : rejoindre avec le même pseudo qu'un joueur **déconnecté** (n'importe quelle phase, `Game.addPlayer` → `reclaim` : même id, points, équipe, nouveau jeton qui invalide l'ancien) ; le téléphone garde la dernière partie 6 h (`kl:last`, `rememberGame`/`recentGame` dans `player/join.ts`) : sur `/` sans code, reprise directe si l'onglet a encore son jeton, sinon code + pseudo préremplis ; oubliée à la fin de partie / « Rejoindre une autre partie », gardée après « Quitter ».
- Rejoindre en cours de partie : après le lancement, `player:join` (pseudo nouveau) crée une demande (`Game.requests`, ack `pending: true`, rien dans la vue TV) ; la télécommande la voit dans `remoteView().admission` (`remote/Requests.tsx`, Accepter / Refuser → `host:admit`, refus = `closed {reason: 'refused'}`) ; réglages `host:settings { autoAdmit, lateScore: 'last' | 'zero' }` (« Comme le dernier » par défaut). Un joueur accepté n'entre jamais pendant une question ni sa correction : `admitAccepted` au début de chaque diapo (`goTo`) et au classement. Téléphone en attente : écran « Demande envoyée » + Annuler (`player:leave` retire la demande) ; une demande dont le téléphone tombe disparaît après la période de grâce. Au podium, les demandes encore en attente sont fermées (`closed {reason: 'late'}`) et plus aucune n'est possible (`started`). Sans télécommande connectée (`Room.remotes` → `Game.setRemoteConnected`), la TV liste les demandes (`HostView.requests`, `host/JoinRequests.tsx` au-dessus de « Suivant ») ; avec une télécommande, `requests` est vide. Un téléphone refusé ne peut plus redemander dans cette partie (`device` = `kl:device` envoyé par `player:join`, `refusedDevices`, erreur `refused` ; id fait par `getRandomValues`, car `randomUUID` n'existe pas en http sur le LAN) ; limites par téléphone d'abord (une salle partage souvent une seule wifi = une IP) : 3 demandes/min par téléphone + 30/min par IP et par salle ; reprendre sa place n'est jamais compté (`Game.takesSeatBack`). Reprise de place : pseudo comparé sans accents ni casse (`normalizeText`). Beaucoup de demandes : « Tout accepter (N) » dès 2 (`host:admit:all` → `Game.admitAll`), sur la télécommande et l'encart TV ; listes à défilement manuel (5 lignes sur la télécommande, 3 sur la TV).
- Code sur la télécommande : Réglages → `remote/JoinCode.tsx` (code, adresse, QR, absent au podium), tiré de l'ack de `host:attach` ; une adresse corrigée sur la TV arrive par l'événement `join`, envoyé aux télécommandes seulement (`JoinInfo` contient le jeton de l'animateur : jamais aux joueurs).
- Terminer une partie : `host:end` ferme la salle pour tout le monde (`closed {reason: 'hostLeft'}` aux joueurs et aux écrans). Depuis la TV : icône d'arrêt (`host/EndGame.tsx`, oui/non en ligne, jamais un clic seul) dans la barre de la salle d'attente et de chaque écran de jeu (le podium garde son bouton) ; depuis la télécommande : Réglages ; depuis l'admin : « Terminer » sur chaque ligne de « Parties en cours » (`DELETE /api/rooms/:code`, admin, 204 / 404 → `sockets.endRoom`).
- Sessions navigateur : `kl:host` (écran TV) et `kl:remote` (télécommande) séparés ; `/host?quiz=` crée toujours la partie demandée.
- Admin : `<dialog>` natif pour les modales ; la remise à zéro `* { margin: 0 }` impose `margin: auto` pour la centrer.
- Éditeur : `PUT /api/quizzes/:id` avec `If-Match` (ETag = hash du quiz) → 409 + copie serveur si quelqu'un a enregistré entre-temps ;
  l'éditeur ne demande rien : il renvoie aussitôt sur la nouvelle version (la dernière sauvegarde gagne). Les onglets d'un même navigateur
  se suivent (`BroadcastChannel` dans `useAutosave.ts`) : un onglet sans modif en attente recharge la copie enregistrée ailleurs, même diapo.
  Sans `If-Match` (MCP, scripts) on écrase. Les diapos vides (`isBlankSlide`) ne partent pas au serveur (`forServer`).
  Annulation : `history.ts` (frappe fusionnée par champ < 1 s), Ctrl+Z / Ctrl+Maj+Z interceptés même dans les champs.
- Médias : `shared/media.ts` (types, `place` auto/top/left/right/full — l'ancien `size` est relu : full → full, sinon auto —, `mediaLayout(media, ratio, slideShape)` : en auto, règle fixe tirée du contenu (`host/slideShape.ts` : tuiles de réponses, texte long) et de la forme du média, jamais d'une mesure, pour que TV, éditeur et vignettes soient identiques, `youtubeId`, `clipSrc`) ; TV et éditeur partagent `host/screens/Placed.tsx` (le média prend exactement la place libre, jamais par-dessus le texte ; colonne de texte resserrée si elle déborde) ; éditeur : glisser l'image sur une zone ou boutons « Place sur la TV » ; correction et résultats de fin : vignette `MediaThumb` ; envois vérifiés par signature (images 8 Mo, vidéo/son
  200 Mo) ; TV : `host/screens/Media.tsx` suit pause et muet, bouton si l'autoplay avec son est refusé ; lecture et réponses
  partagent la même clé d'écran dans `Stage` (le clip ne redémarre pas). CSP : `media-src` http(s), `frame-src` youtube-nocookie.
- Réponses libres : `shared/text.ts` `answerMatches` (ligatures œ/æ, sans espaces ni tirets, fautes tolérées : 0 sous 5
  caractères ou avec un chiffre, 1 jusqu'à 8, 2 au-delà ; émoji comparés tels quels). Égalités = même rang (1, 2, 2, 4).
- Téléphone : le résultat (« Bien vu ! ») attend `revealDelayMs()` + 300 ms (`Held` dans `PlayerApp`) pour ne pas devancer la TV.
- Résultats de fin : le moteur garde chaque question jouée (`log`, réponses dans l'ordre du quiz ; `n` = numéro parmi les notées, `null` pour un avis) ; les questions d'avis (sondage, nuage) sont des pages du défilement ←/→ avec leur décompte anonyme (`opinion`), jamais des colonnes de la grille ; grille : tous les joueurs, au-delà de 14 questions des cases de 3,5 rem qui défilent (rang, nom, points, en-tête et totaux fixés) ; détail : liste resserrée dès 6 joueurs, 2 colonnes dès 9, regroupée au-delà de 12 ; `server/engine/results.ts`
  construit la grille + titres drôles + la question ouverte ; `host:results` { show: 'podium' | 'grid' | n } (TV ou télécommande),
  vue podium `results` / `graded` ; jamais envoyé aux joueurs. Navigation pure : `web/src/host/results.ts`.
- TV grand écran : tout `/host` est dessiné pour 1280×720 puis mis à l'échelle d'un bloc (`host/zoom.ts`, CSS `zoom` : ×1,5 en 1080p, ×3 en 4K, ×0,9 dans une fenêtre de portable ; sous ×0,5 = fenêtre de téléphone, mise en page responsive à ×1) ; dedans, pas de `vh`/`dvh` : utiliser `var(--tv-h)` (`--tv-h: 720px` dans les aperçus de l'éditeur). La barre de l'animateur garde toujours `--tv-bar-h` (88 px) en bas ; l'éditeur et l'aperçu réservent la même place (`canvas.module.css` `.tv`), donc la diapo de l'éditeur = l'écran TV. Pendant une question, le compte à rebours est DANS cette bande (portail `host/timerSlot.ts` vers `Stage`, pleine largeur jusqu'à « Suivant » ; icônes et Pause flottent par-dessus à gauche seulement quand la souris bouge ou en pause) ; sans barre (éditeur, aperçu) `.qGrid > .timer` est posé dans la même bande (`top: 100%`). Jamais de scroll dans la colonne de texte de l'éditeur. Question au-dessus des réponses trop haute pour sa place : `Placed` la recalcule (ResizeObserver) jusqu'à 3 crans (`data-shrink` : pleine largeur, puis ×0,85, ×0,7) ; 5–6 réponses = tuiles de 72 px. Une image sous la question (carte d'épingle, mur de post-it, exemples de l'éditeur) porte `data-fill` : elle prend la place que la question laisse (au moins ~36 % de la hauteur), jamais une hauteur fixe ; dans l'éditeur, « Remettre dans l'ordre » passe en 2 colonnes dès 4 éléments.
- Réactions : `player:react {emoji}` (liste fixe `shared/reactions.ts`, 3 par 1,5 s et par joueur, coupables via `host:settings {reactions}` depuis la télécommande) → événement `reaction` vers la TV et les télécommandes seulement, hors vue ; TV : `host/ReactionLayer.tsx` (couloir à droite) ; téléphone : `player/Reactions.tsx`, jamais pendant le choix d'une réponse. Aperçu aussi depuis « Mes quiz ».
- Nuage de mots (`word_cloud`, sans points, 1–3 mots/joueur, réponse `{ words }`) : regroupement `shared/cloud.ts` (casse/accents,
  orthographe la plus fréquente, 60 mots max), correction `{ kind: 'cloud' }` ; TV : `host/cloud.ts` (placement en spirale testé, en
  unités abstraites) + `screens/WordCloud.tsx` (police mesurée au canvas, % et cqw) ; couleurs = accent / texte / texte secondaire seulement.
- Échelle (`scale`, sans points) : `1-5` (défaut) ou `0-10` (NPS), mots facultatifs `low`/`high`, réponse `{ value }` ; `shared/scale.ts`
  (`tallyScale`, `scaleStats` : moyenne à 1 décimale, note la plus donnée, NPS = promoteurs 9–10 − détracteurs 0–6 en %), correction
  `{ kind: 'scale', counts }` ; TV : `screens/ScaleBars.tsx` (barres + moyenne ou NPS à droite, `narrow` = résumé au-dessus dans les résultats) ;
  téléphone : `answers/ScaleKeys.tsx` (colonne 5 → 1, ou pavé 4 × 3 pour 0–10, envoi au toucher) ; passifs NPS en `--text-3` (le `--ans-3` est vert dans certains thèmes).
- Épingle (`pin`, notée) : fond = carte intégrée (`web/public/maps/{france,europe,monde}.svg`, générées par `scripts/build-maps.ts` depuis world-atlas, projection de `shared/pin.ts` : x ↔ longitude, y ↔ latitude) ou photo envoyée (`ratio` = largeur / hauteur) ;
  réponse `{ x, y }` en 0..1 depuis le coin haut gauche ; `shared/pin.ts` : distance en km (haversine) sur une carte, en % de la largeur sur une photo,
  points pleins dans le cercle `radius` puis dégressifs jusqu'à 4 × ; la cible n'est jamais envoyée avant la correction (`PublicQuestion` n'a que le fond), un téléphone ne reçoit que sa propre épingle ;
  cible en `{lat, lon}` acceptée par le validateur sur une carte (MCP). TV : `screens/PinReveal.tsx` (épingles du plus loin au plus près en `PIN_DROP_MS` = 3 s au total, le téléphone attend autant via `revealDelayFor`) + `Board.tsx` ;
  téléphone : `answers/PinPad.tsx` (mire fixe, carte qui glisse, pincer ou +/−, logique pure `pinView.ts`) ; éditeur : clic sur la carte place la réponse ; la photo compte dans `mediaUsage`.
- Remue-méninges (`brainstorm`, sans points, réponses `{ ideas }` puis `{ votes }`) : UNE diapo, deux tours dans la phase `answering` (`Game.stage` `'ideas'` → `'vote'`, chacun son compte à rebours : `timeLimit` puis `voteTime`) ; le tour des idées finit quand tout le monde a répondu, que `MAX_IDEAS` (24) est atteint, au temps, ou quand l'animateur fait « suite » (→ vote) ; moins de `MIN_IDEAS_TO_VOTE` idées = pas de vote, direct à la correction ; le vote finit quand tous ceux qui ont de quoi voter ont voté. `shared/brainstorm.ts` (`addIdeas` fusionne les doublons en une idée à plusieurs auteurs, `votableIdeas` = pas ses propres idées, `cleanVotes`, `rankIdeas`). La vue joueur ne reçoit les idées qu'au vote et sans les siennes (`forPlayer` dans `views.ts`) ; `answered` / `total` comptent les votes pendant le vote ; correction `{ kind: 'brainstorm', ideas }` classée, `authors` (ids) vide tant que la télécommande n'a pas fait `host:settings { authors: true }` (`Game.setShowAuthors`, l'état est dans `HostView.authors`) ; la télécommande voit toujours les auteurs (`remoteView().live`, aussi après la correction). Résultats de fin : page d'avis `opinion: { kind: 'brainstorm' }` (auteurs nommés seulement s'ils sont montrés). TV : `screens/PostItWall.tsx` + `host/wall.ts` (placement pur et testé, `ratio` selon la place) ; téléphone : `answers/Words.tsx` (labels `IDEA_LABELS`) puis `answers/VotePad.tsx`, l'écran est reconstruit à chaque tour (clé `index:stage`).
- Cartes de la grille des types (`admin/sidePanel.ts` `CARDS`) : un type + réglages prêts (`preset`) et `is` pour la reconnaître (`cardOf`) ; « Échelle NPS » = échelle 0–10. « Question ouverte » = remue-méninges `votes: 0` (pas de tour de vote, `endIdeas` révèle directement ; `t.tv.modeOf`, `ANSWER_LABELS`). « Épingle d'avis » = épingle `opinion: true` (sans cible ni points ; « avis » se teste par `isOpinion(q)` sur la question, plus seulement par le type ; correction `target: null`, page de résultats `opinion: { kind: 'pin' }`). Textes propres à l'éditeur des cartes dans `i18n/editorCards.ts` (hors du bundle joueur). Diapos d'info : `layout` (`shared/content.ts` : classic (absent), title, list = une puce par ligne de `body`, quote = `body` cité / `title` auteur, media = média plein écran + légende) ; rendu commun TV/éditeur `host/screens/ContentText.tsx`.
- Mélanger les questions : avant le lancement seulement (case du menu « Lancer », `ui/LaunchDialog.tsx`, puis bouton « Dans le désordre » de la salle d'attente ou télécommande → `host:settings`) ; le quiz ne le stocke plus. Une diapo `keepPlace: true` (case « Ne jamais déplacer cette diapo » dans l’éditeur, bloc « Ordre des diapos », toutes les diapos) garde son numéro : `arrangeQuestions` (`server/engine/game.ts`) mélange les autres entre les numéros libres.
- Dossiers de « Mes quiz » : `data/folders.json` (id → nom, `shared/folders.ts` `cleanFolder`, 40 caractères), hors des quiz exprès (ni ETag, ni date, ni export ne bougent) ; `folder` dans la liste, `PUT /api/quizzes/:id/folder {folder: nom | null}` ; un nom équivalent (accents, casse) rejoint le dossier existant ; un dossier vide n'existe plus. Web : `FolderDialog.tsx`, `foldersOf` / `inFolder` dans `admin/quizzes.ts`, filtre gardé dans `sessionStorage` (`kl:folder`).
- Fichiers du front : `web/vite.config.ts` écrit un `.br` et un `.gz` à côté de chaque js/css/svg, `server/http/static.ts` les envoie tels quels (en http sur le LAN un navigateur ne demande que gzip) ; `/assets` (nom avec hash) = cache d'un an, `avatars` / `maps` / `music` = un jour : remplacer un de ces fichiers sans changer son nom met jusqu'à un jour à se voir.
- CI : `.github/workflows/ci.yml` (tests ; types + build + budget) sur chaque PR et sur `main`.
- Consigne par type : `screens/Instruction.tsx` (icône du type `ui/TypeIcon.tsx`, nom du mode, « Choisis la bonne réponse sur ton téléphone », pastille « Sans points » pour les avis) : grande pendant la lecture, fine au-dessus des réponses ; le téléphone a le même repère au-dessus de la question. Textes dans `t.tv.modes` / `t.tv.howTo`.
- Compte à rebours : les vues portent `remainingMs` (qui diminue à chaque renvoi) ET `totalMs` (durée de la phase, stable, y compris après une pause) ; toute barre / anneau se calcule sur `totalMs`.
- YouTube : l'embed démarre toujours muet (seul moyen d'autoplay) sans interface (`controls=0`, bandeau du titre rogné par un zoom ×1,16, `pointer-events: none`) ; le son revient si la page a déjà eu une touche ou un clic (`navigator.userActivation`), sinon bouton « Activer le son ».
- Défilement automatique : réglage `autoAdvance` (0, 5, 10 ou 20 s ; `shared/auto.ts`), choisi dans « Jouer » (`auto=` dans le lien `/host`) ou sur la télécommande (`host:settings`) ; le moteur enchaîne tout seul correction (délai + 1,5 s d'animation, + 3 s pour une épingle), classement (délai) et diapo (×2), jamais le lancement ni le podium ; `next()` à la main annule le pas automatique ; les vues portent `autoAdvance` et `autoNext` (TV : pastille `NextIn.tsx` « Suite dans N s »).
- Avatars (`avatar` = un personnage déguisé, un dessin OU un emoji hérité) : `shared/dressed.ts` — `@base.chapeau.visage.cou.p` (points, `-` = rien, `p` = pastille de la couleur du joueur), ex. `@panda.crown.-.bow.p`, suivi si le joueur a dessiné dessus de son dessin (`@panda.crown.-.bow.p~Bxy|…`, `ink` dans `parseDressed`, 600 caractères au plus) ; 17 animaux + 8 monstres (un seul onglet « Personnages »), 17 chapeaux, 11 accessoires de visage, 7 de cou, dont des pièces absurdes (cône, canard, baguette, tuba, bec de canard, cape, bouée…). Chaque pièce est un SVG dessiné pour le projet (`web/public/avatars/<genre>-<id>.svg`, même toile `viewBox="-8 -12 216 216"`) et tous les visages partagent le même gabarit (yeux, museau, haut de la tête au même endroit) : une combinaison = les images empilées dans l'ordre base, cou, visage, chapeau (`dressedLayers`), rien à mesurer ni à placer. Ajouter une pièce = dessiner le SVG sur le même gabarit, l'ajouter à la liste de `dressed.ts` et son nom à `i18n/parts.ts` ; `tests/shared/dressed.test.ts` vérifie que chaque pièce a son fichier, la même toile, rien d'actif dedans (pas de script ni de lien) et qu'aucun fichier n'est orphelin. `shared/doodle.ts` empaquette un dessin au doigt en une chaîne `~…` (traits séparés par `|`, 1 caractère de couleur + 6 × l'indice de largeur (`DOODLE_WIDTHS` : normal, fin, épais ; un vieux dessin se lit en largeur normale) puis des paires x/y sur une grille 64 × 64, base64url ; 600 caractères et 12 traits au plus ; `fitDoodle` aligne sur la grille et simplifie jusqu'à tenir ; `avatarText` (dans `dressed.ts`) = 🎨 pour un dessin, l'emoji le plus proche pour un personnage, dans les listes et l'historique). `sanitizeAvatar` / `validAvatar` (`server/engine/names.ts`) acceptent les trois. `player:profile {avatar?, color?}` (salle d'attente seulement, 12 par 3 s, refus `shape`/`started`/`locked`) → `Game.setProfile` ; `host:avatar:reset {playerId}` remplace par un personnage au hasard et verrouille l'avatar (`avatarLocked` dans la vue joueur du lobby). Web : `ui/Avatar.tsx` dessine personnage (cadre carré 1,5 em, plaque de couleur derrière la tête si `p`), emoji ou SVG et prend `color` (anneau autour d'un dessin) ; téléphone : `player/ProfilePicker.tsx` (entrée et salle d'attente : aperçu, « Dessiner », couleur) + `PartsPicker.tsx` chargé à la demande avec ses textes `i18n/parts.ts` et son CSS `parts.module.css` (`LazyPartsPicker.tsx`, budget joueur : ≈ 98,8 / 100 Ko), `DoodlePad.tsx` aussi à la demande avec `doodle.module.css` (ouvert sur un personnage il dessine par-dessus, taille du trait par un vrai curseur Fin / Moyen / Épais ; mettre le CSS d'un composant rare dans son propre module, sinon il pèse dans le premier chargement), logique pure `doodlePad.ts`, `join.ts` `startingProfile` (`kl:avatar` / `kl:color`, nouvel arrivant = personnage au hasard).
- Podium : confettis (`host/Confetti.tsx`, physique pure `host/confetti.ts` : deux canons depuis les coins puis une pluie légère, couleurs du thème, rien en `prefers-reduced-motion`, une seule fois par partie même si on revient des résultats), marches qui poussent, avatar du gagnant qui saute.
- Qui a répondu quoi (voulu par Romain, avis compris) : la télécommande voit la réponse de chacun (`RosterEntry.answer`, jamais envoyée à la TV ni aux joueurs), la correction TV d'un quiz / sondage met les avatars des votants sous chaque barre (`Voters` dans `Reveal.tsx`, `pickedBy`), et la page de résultats d'une question d'avis a un bouton « Qui a répondu quoi » / « Voir le résultat » (`focus.answers` rempli pour les avis, sans coche juste/faux).
- Vues TV : les mises à jour « N ont répondu » sont groupées toutes les 250 ms (`HOST_UPDATE_MS`), les changements de phase partent tout de suite.
- Tests réseau : les clients doivent répondre au `ping` (`ack(true)`), sinon le RTT reste à 0.
- Téléphone en jeu : écran gardé allumé (`ui/useWakeLock.ts`, sinon Android gèle la page entre deux questions et la connexion meurt) ; retour sur la page après ≥ 3 s caché → reconnexion immédiate (`net/resume.ts`, `useResume.ts`) ; un seul socket par page, créé hors de React (`playerSocket` dans `PlayerApp.tsx`). Affichage par défaut = « Juste les formes » (`loadPrefs`).
