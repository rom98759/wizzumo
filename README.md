# Kahoot Local 🎮

Clone de Kahoot **100% hors ligne**, jouable sur ton réseau local (WiFi ou Ethernet). Aucune connexion internet requise une fois installé.

> **Refonte en cours (branche `rewrite`)** : le serveur a été réécrit en TypeScript (moteur, API, temps réel).
> La nouvelle interface web arrive ensuite ; les sections plus bas décrivent encore l'ancienne version.

## Développement

Prérequis : Node.js 24 ou plus (TypeScript exécuté nativement, pas de build serveur).

```bash
npm install
npm test          # tests unitaires, API, sockets et simulation de 100 bots
npm run check     # vérification des types (tsc --noEmit)
npm start         # serveur sur le port 3000 (PORT, DATA_DIR, ADMIN_PASSWORD, PUBLIC_URL configurables)
npm run sim -- --players 200 [--teams]   # partie complète jouée par des bots, avec latences
```

## Installation

```bash
cd kahoot-local
npm install
```

## Lancement

```bash
npm start
```

Le serveur démarre sur le port `3000` et affiche les URLs utiles dans la console (hôte, admin, joueurs).

## Utilisation

1. **Sur le PC hôte** (celui qui projette/partage l'écran) : ouvre `http://localhost:3000/host.html`
2. L'hôte choisit un quiz, clique sur "Créer la partie" → un code à 4 chiffres + un QR code apparaissent
3. **Sur les téléphones**, connectés au même réseau WiFi : scanne le QR code, ou ouvre `http://<IP-DU-PC-HOTE>:3000` et entre le code + un pseudo + un avatar
4. L'hôte clique sur "Démarrer la partie"
5. Chaque question s'affiche d'abord seule quelques secondes (temps de lecture), puis les réponses s'ouvrent avec un timer. Si tout le monde a répondu, on passe directement à la correction sans attendre la fin du timer
6. Scoring type Kahoot (500 à 1000 points selon la vitesse, x2 si la question est en points "double"), avec séries de bonnes réponses (streak) et écart affiché entre les deux premiers
7. Podium animé 3-2-1 à la fin de la partie

## Gérer les quiz (interface admin)

Va sur `http://localhost:3000/admin/` pour créer, éditer ou supprimer des quiz visuellement — plus besoin d'éditer le JSON à la main (mais tu peux toujours le faire, voir plus bas). L'éditeur de questions est présenté en diaporama (liste des questions à gauche, réordonnable par glisser-déposer, édition au centre, réglages à droite), avec un choix de thème visuel par quiz (presets, pas encore appliqués à l'écran hôte/joueur).

Types de questions disponibles :
- **Quiz** : 2 à 6 réponses, une seule bonne réponse ou plusieurs (case "Autoriser plusieurs bonnes réponses")
- **Vrai / Faux**
- **Sondage** : pas de bonne réponse, juste une répartition des votes affichée à l'hôte
- **Diapo de contenu** : pas de question, juste du texte/une image affichés (intro, transition, etc.), l'hôte passe à la suite manuellement

Pour chaque question tu peux configurer : temps de lecture, temps de réponse, points (aucun/simple/double), mélange des réponses, image (URL).

L'onglet **Historique** de l'admin liste les parties jouées (quiz, date, podium).

## Éditer les quiz en JSON directement (optionnel)

Chaque quiz est un fichier dans `data/quizzes/<id>.json` :

```json
{
  "id": "mon-quiz",
  "title": "Mon quiz perso",
  "shuffleQuestions": false,
  "questions": [
    {
      "type": "quiz",
      "question": "Ma question ?",
      "options": ["Réponse A", "Réponse B", "Réponse C", "Réponse D"],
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

Redémarre le serveur après modification manuelle (l'admin, lui, recharge automatiquement).

## Architecture

```
kahoot-local/
├── server/
│   ├── server.js         # Express + Socket.IO + moteur de jeu
│   ├── quizStore.js       # CRUD des quiz (data/quizzes/*.json)
│   └── historyStore.js    # Historique des parties (data/history.json)
├── public/
│   ├── host.html / index.html / admin/   # build output des 3 apps front (généré, ne pas éditer)
│   └── css/style.css
├── admin-app/              # source de la SPA admin (React + Vite) — `npm run build` la génère dans public/admin/
├── host-app/                # source de l'écran hôte (React + Vite) — `npm run build` la génère dans public/host.html
├── player-app/               # source de l'écran joueur (React + Vite) — `npm run build` la génère dans public/index.html
├── shared/                    # composants et utilitaires React partagés par les 3 apps front
├── data/
│   ├── quizzes/            # Un fichier JSON par quiz
│   └── history.json        # Historique des parties
└── package.json
```

## Déploiement permanent (optionnel)

```bash
npm install -g pm2
pm2 start server/server.js --name kahoot-local
pm2 save
```

## Ce qui a été ajouté dans cette version

- Types de questions : Quiz, Vrai/Faux, Sondage, Diapo de contenu
- Réponses simples ou multiples, points configurables (aucun/simple/double)
- Auto-passage quand tout le monde a répondu
- Séries de bonnes réponses (streak) + écart de points affiché
- Podium animé 3-2-1, flèches de progression au classement
- Question affichée seule avant les réponses (temps de lecture)
- Mélange aléatoire des questions et/ou des réponses
- QR code pour rejoindre
- Avatars (emoji)
- Interface d'admin complète (créer/éditer/supprimer des quiz, tous types de questions)
- Historique des parties

## Pistes encore ouvertes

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




## AVANT PISTE amelioration :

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