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

## Notes reprises de l'ancien README (avant la refonte)

### Pistes encore ouvertes

- Appliquer le thème choisi dans l'admin à l'écran hôte/joueur (fond, couleurs), et ajouter la musique d'ambiance
- Vidéo intégrée et bibliothèque de médias (GIF, images libres de droit) en direct
- Types de question supplémentaires : curseur, échelle, question ouverte, puzzle
- Mode Team Battle / Rapid Fire / Mystery Mode
- Base de données (SQLite) au lieu de fichiers JSON, pour un historique plus riche
- M'informer quand il manque la bonne reponse dans edition (thunbail en rouge par exemple)
- Auto save dans interface admin edition (avec toast en bas discret pour informer)
- Si je save enregistrer il me sort de mon mode modifier
- Personaliser avatar (personnage, tenue, ... juste la tete)
- Refonte de l'host complete
- Afficher image et question sur host + contour autour de question + reponse.
- Afficher le theme sur host + admin preview.
- Ajouter sur admin un preview des slides.
- Garder sur chaque page si deconnexion ou autre revenir sur la meme page (exemple en plein jeu revenir au meme endroit ou pendant edition admin revenir sur meme slide au meme endroit)
- Ajouter d'autres types de question
- Deconnexion des user si host couper
-




### AVANT PISTE amelioration :

- Afficher la bonne reponse apres chaque question
- UI d'admin, édition directe des slides question
- Configuration d'un avatar
- Theme fond d'ecran et musique
- Optimisation du temps de reponse entre user et server
-
- Si tout le monde a fini de repondre alors directement passer suivant
- Afficher la reponse apres la reponse apres chaque question
- Mettre des petit message si un joueur cumule les bonnes reponse ou l'ecart entre deux joueurs comme kahoot
- Modes de jeu additionnels (Team Battle, Rapid Fire, Mystery Mode)
- Diffrentes type de questions :
  - Quiz simple (2 a 6 reponses )
  - Vrai / faux
  - Curseur
  - Puzzle
  - Sondage
  - Echelle entre x et x
  - Question ouverte
  - Diapo simple sans question presentation (Texte, media, integration video)
- Configurer nombre de point par question (aucun, simple, double)
- Insertion de media en direct avec bibliotheque de media (gif, image libre de droit, image en tout genre, video)
- Reponse simple ou multiple
- Configurer le temps par question
- Questions avec image/audio (le format JSON le permettrait facilement en ajoutant un champ `media`)
- Persistance SQLite pour un historique de parties multi-sessions
- QR code généré automatiquement pour rejoindre plus vite depuis mobile
- Possibilite de random sur question ou sur quiz complet (question ou ordre reponse)
- Ameliorer interface pour resemble plus a kahoot
  - Presentation ecran principal :
    - Interface centrer pour la question + les reponses
    - Buton next en haut a droit
    - Animation pour le classement final 3 2 1
    - Afficher le nombre de joueur qui ont fini
    - Animation du classement entre les question avec montee et descente
    - Affichage des reponses apres chaque question (pour la suite)
    - Mettre d'abord la question le temps de lire et ensuite afficher la questions + reponses possible
  - Uniquement pour l'admin:
    - Interface pour ajouter/modifier un quiz (type powerpoint)
    - Voir historique
    - Ajout des quiz dans une base de donnée
  - Utilisateur
    - Interface epurer pour telephone
    - Indication si reussit ou echoue apres la question
    -