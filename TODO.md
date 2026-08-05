# TODO

Liste unique fusionnée des idées notées dans le README puis PISTES.md. Renommé
en TODO.md et mis à jour après la réécriture React de l'écran hôte/joueur.

## Écran hôte / joueur

Tout ce bloc a été traité dans la réécriture React (host.html/index.html →
`host-app/`, `player-app/`, composants partagés dans `shared/`).

- [x] Réécriture complète de l'écran hôte et de l'écran joueur en React
- [x] Refonte complète de l'host
- [x] Interface façon Kahoot : question + réponses centrées, contour visuel (`.game-frame`), bouton "suivant" en haut à droite (`.top-bar`/`.next-btn-top`)
- [x] Avant de lancer une partie, configurer si on veut mélanger les questions (case à cocher dans le lobby host, surcharge le réglage du quiz pour cette partie)
- [x] Afficher le thème sur l'host (badge, thème importé depuis `shared/themes.js` — plus de duplication `THEME_LABELS`)
- [x] Afficher le nombre de joueurs qui ont fini de répondre
- [x] Indication de réussite/échec juste après avoir répondu + points (côté joueur)
- [x] Page host, dérouler question : question → réponses → reveal avec petit graphe de répartition par réponse (avant limité aux sondages) → classement intermédiaire animé avec message de streak
- [x] Garder la même page/le même endroit en cas de déconnexion (reprendre en jeu là où on était) — token de session en `sessionStorage`, grace period serveur (25s), resynchronisation automatique
- [x] Déconnexion des joueurs si l'hôte coupe la partie (avec grace period avant de couper pour de bon, au lieu d'une coupure immédiate)
- [ ] **Optimiser le temps de réponse entre joueur et serveur** — non traité, hors scope de la réécriture (nécessiterait du profiling réseau dédié)
- [x] Reconnexion : vérification manuelle de bout en bout — coupure réseau joueur en pleine question (rejoin sur la même question, timer réduit correctement), refresh joueur, fermeture d'onglet (pas de rejoin, rejet si partie déjà commencée), refresh host (resync liste joueurs + question/leaderboard courante), dépassement de la grace period joueur (retiré de `host:playersUpdate`/dénominateur `maybeAutoReveal`) et host (room détruite, `game:hostLeft` envoyé). Tout validé en navigateur sur le build de prod.

## Personnalisation

- [ ] Appliquer réellement le thème choisi dans l'admin à l'écran hôte/joueur (fond, couleurs) — toujours juste stocké + badge texte, pas de re-skinning des couleurs de jeu
- [ ] Musique d'ambiance
- [ ] Avatar personnalisable (personnage + tenue, pas juste un emoji tête)

## Types de questions & contenu

- [ ] Nouveaux types de questions : curseur, échelle (min-max), question ouverte, puzzle, classement réponses
- [ ] Vidéo intégrée + bibliothèque de médias en direct (GIF, images libres de droit)
- [ ] Support audio dans les questions (le champ media gère déjà l'image)

## Interface admin

- [x] Preview des slides dans l'admin (`SlidePreview`/`SlideListItem`) — la préview ne reflète pas encore les couleurs du thème (lié au point non fait ci-dessus)
- [x] Garder la même slide ouverte en cas de retour dans l'éditeur (`getLastSlideIndex`/`setLastSlideIndex`)
- [x] Alerte visuelle (vignette rouge) quand il manque une bonne réponse en édition
- [x] Auto-save en édition avec toast discret de confirmation
- [x] Fix : sauvegarder ne doit pas sortir du mode édition
- [x] Fix : image doit être en dessous du texte
- [x] Fix : si image dans la question les boutons sont décalés vers le bas
- [x] Texte : limite de longueur sur question/texte libre/réponses (`QUESTION_MAX_LENGTH`/`BODY_MAX_LENGTH`/`OPTION_MAX_LENGTH`) — la limite est en nombre de caractères, pas explicitement en nombre de sauts de ligne comme demandé à l'origine ; à revoir si le rendu pose encore problème en pratique
- [ ] Fix : si l'URL d'image n'existe pas, afficher quand même un espace vide plutôt qu'une icône d'image cassée (pas de gestion `onError` sur les `<img>` actuellement)
- [ ] Bouton ajouter une image → overlay avec URL / upload / bibliothèque de médias : fait (`MediaPickerOverlay`) ; **manque encore l'onglet "images libres de droit"**
- [ ] Mode édition : preview overlay live plein écran de la slide en cours d'édition (n'existe pas encore — le seul "overlay" du code est `MediaPickerOverlay`)
- [ ] Fix : si l'URL d'image n'existe pas, afficher quand même un espace vide plutôt qu'une icône d'image cassée (pas de gestion `onError` sur les `<img>` actuellement)
- [ ] Déplacer le mode "mélanger les questions" vers l'interface host — **partiellement fait** : le contrôle existe maintenant côté host (override par partie), mais le réglage par défaut est toujours éditable dans l'admin (`SettingsPanel`/quiz) ; à décider si on le retire complètement de l'admin ou si on le garde comme valeur par défaut

## Technique / infra

- [x] Refonte complète de l'organisation des fichiers — `admin-app/`, `host-app/`, `player-app/` sont maintenant 3 dossiers frères autonomes à la racine (chacun avec son propre `index.html`/`host.html`, `vite.config.js`, `src/`), `shared/` est un 4e dossier frère importé via l'alias Vite `@shared/...`. Suppression du hack de build `flattenHtml` (le HTML de chaque app vit désormais directement à la racine de son app). Voir `docs/superpowers/specs/2026-08-04-frontend-restructure-design.md`.
- [ ] Base de données (SQLite) au lieu de fichiers JSON, pour un historique plus riche

## Modes de jeu additionnels

- [ ] Team Battle / Rapid Fire / Mystery Mode
