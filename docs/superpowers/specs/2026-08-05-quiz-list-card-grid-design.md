# Refonte de la liste de sélection des quiz (admin) en grille de cartes

## Contexte

L'écran d'administration (`admin-app/src/components/QuizListView.jsx`) liste
les quiz sous forme de lignes texte (`.quiz-list-row`) : titre + nombre de
questions, avec deux actions (▶️ Jouer, Modifier). Le champ `quiz.theme`
(preset visuel choisi dans l'éditeur, `shared/themes.js`) est stocké sur
chaque quiz mais n'est affiché nulle part — ni dans cette liste, ni côté
host/player (cf. `CLAUDE.md`, section `admin-app/`).

Trois pistes de redesign ont été maquettées (grille de cartes, liste
enrichie, tableau dense — voir l'artifact partagé en conversation) et
comparées avec de vraies données de test (`data/quizzes/*.json`). La piste
retenue est la **grille de cartes** : chaque quiz devient une vignette dont
le bandeau reprend la couleur du thème, ce qui donne enfin un usage visuel à
ce champ.

## Architecture cible

```
admin-app/src/components/
├── QuizListView.jsx   (modifié — grille + recherche au lieu de la liste)
└── QuizCard.jsx        (nouveau — une carte, suit le pattern déjà utilisé
                          par QuizEditor/SlideListItem.jsx pour un item de liste)
```

- `QuizListView.jsx` garde son fetch (`getQuizzes()`) et ses états
  (chargement / erreur / vide), inchangés dans leur logique. Ajouts : un
  champ de recherche (filtre côté client sur `title`, insensible à la
  casse) et le rendu en grille (`.quiz-grid`) au lieu de `.quiz-list-row`.
  La carte "+ Nouveau quiz" reste la première tuile de la grille.
- `QuizCard.jsx` reçoit un quiz (`{ id, title, questionCount, theme }`) et
  les callbacks `onEdit`/`onPlay` (mêmes handlers que `onEdit`/le lien
  `href` actuels de `QuizListView`). Rendu : bandeau coloré selon `theme`
  (initiale du titre en surimpression), titre, chip thème (libellé +
  pastille), nombre de questions, actions Jouer/Modifier révélées au survol
  (`:hover`/`:focus-within`, pour rester accessible clavier).
- Aucune nouvelle action : pas de suppression rapide depuis la carte (reste
  dans `QuizEditor.jsx` comme aujourd'hui).

## Données

`GET /api/quizzes` (`server/server.js:318`) ne renvoie actuellement que
`{ id, title, questionCount }`. Il faut y ajouter `theme` :

```js
res.json(quizzes.map(q => ({ id: q.id, title: q.title, questionCount: q.questions.length, theme: q.theme })));
```

`q.theme` est déjà normalisé par `quizStore.js` (`normalizeQuiz`, défaut
`"classic"` si absent) — aucun autre changement backend.

## Style

Nouvelles règles dans `public/css/style.css`, ajoutées à côté du bloc
`.admin-card`/`.quiz-list-row` existant (~ligne 409-436) : `.quiz-grid`,
`.quiz-card`, `.quiz-card-poster` (+ variantes `.theme-classic`,
`.theme-neon`, `.theme-sombre`), `.quiz-card-body`, `.quiz-card-actions`,
`.quiz-card-new` (tuile "+ Nouveau quiz"), `.theme-chip`. Les couleurs des
bandeaux/pastilles réutilisent telles quelles les valeurs `primary`/`accent`
des 3 presets de `shared/themes.js` (pas de nouvelle couleur inventée). Le
champ de recherche réutilise le style `input` global existant.

L'ancien style `.quiz-list-row` est supprimé une fois la migration faite
(plus utilisé après ce changement).

## Hors scope

- Pas de miniature réelle du contenu du quiz (rendu de la première slide via
  `shared/utils/slideCanvas.js`) : nécessiterait de charger chaque quiz en
  entier depuis la liste (N+1 requêtes ou nouvel endpoint dédié), disproportionné
  pour un simple écran de sélection. Le bandeau reste couleur + initiale.
- Pas de tri ni de colonne "dernière modification" (ce sont des éléments des
  pistes B/C, pas retenues).
- `host-app/`, `player-app/` : aucun changement (le thème n'est toujours pas
  consommé côté jeu, hors scope de cette passe).

## Vérification

1. `npm run build` puis `npm start`, ouvrir `/admin/` :
   - la grille affiche une carte par quiz de `data/quizzes/`, bandeau coloré
     selon le thème réel de chaque fichier (`classic` par défaut si le champ
     est absent) ;
   - la recherche filtre les cartes en direct ;
   - le survol (et le focus clavier, `Tab`) révèle Jouer/Modifier ;
   - "Modifier" ouvre bien l'éditeur du bon quiz, "Jouer" pointe vers
     `/host.html?quiz=<id>&autostart=1` comme aujourd'hui ;
   - états vide (aucun quiz) et erreur (API down) restent lisibles dans la
     grille.
2. `npm run dev:admin` (en parallèle de `npm start`) : HMR fonctionne sur
   `QuizListView.jsx`/`QuizCard.jsx` sans rechargement complet.

## Risques

- Oubli du champ `theme` dans la réponse API → toutes les cartes retombent
  sur la couleur par défaut (`classic`) ; détecté immédiatement en visuel à
  l'étape 1 de vérification, pas d'erreur silencieuse côté serveur.
- Icônes actions au survol uniquement → sur écran tactile (pas de `:hover`),
  s'assurer que `:focus-within` ou un tap sur la carte suffit à les révéler.
