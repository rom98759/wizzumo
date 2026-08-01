# Kahoot Local 🎮

Clone de Kahoot **100% hors ligne**, jouable sur ton réseau local (WiFi ou Ethernet). Aucune connexion internet requise une fois installé.

## Installation

```bash
cd kahoot-local
npm install
```

## Lancement

```bash
npm start
```

Le serveur démarre sur le port `3000` et affiche l'adresse IP à utiliser dans la console.

## Utilisation

1. **Sur le PC hôte** (celui qui projette/partage l'écran) : ouvre `http://localhost:3000/host.html`
2. Trouve l'IP locale du PC hôte si besoin :
   ```bash
   ip a | grep "inet " | grep -v 127.0.0.1
   ```
3. **Sur les téléphones/PC des joueurs**, connectés au même réseau WiFi : ouvre `http://<IP-DU-PC-HOTE>:3000`
4. L'hôte choisit un quiz, clique sur "Créer la partie" → un code à 4 chiffres apparaît
5. Les joueurs entrent le code + leur pseudo
6. L'hôte clique sur "Démarrer la partie"
7. Les questions s'enchaînent avec un timer, scoring basé sur la rapidité (500 à 1000 points par bonne réponse)

## Ajouter tes propres quiz

Édite `data/quizzes.json`, ou ajoute un nouvel objet dans le tableau, au format :

```json
{
  "id": "mon-quiz",
  "title": "Mon quiz perso",
  "questions": [
    {
      "question": "Ma question ?",
      "options": ["Réponse A", "Réponse B", "Réponse C", "Réponse D"],
      "correctAnswer": 0,
      "timeLimit": 15
    }
  ]
}
```

- `correctAnswer` est l'index (0 à 3) de la bonne réponse dans `options`.
- `timeLimit` est en secondes.

Redémarre le serveur (ou recharge `/host.html`, la liste des quiz est rechargée à chaque création de partie) après modification.

## Architecture

```
kahoot-local/
├── server/
│   └── server.js        # Express + Socket.IO + logique de jeu (rooms, timer, scoring)
├── public/
│   ├── host.html / index.html
│   ├── js/host.js / player.js
│   └── css/style.css
├── data/
│   └── quizzes
│       └── quizzes.json # Mes quizzes
└── package.json
```

## Déploiement sur ton VPS / usage permanent (optionnel)

Si tu veux le garder tournant en local en permanence (par exemple sur ta ThinkPad ou un Raspberry Pi sur ton réseau domestique), tu peux le lancer avec `pm2` :

```bash
npm install -g pm2
pm2 start server/server.js --name kahoot-local
pm2 save
```

## Pistes d'évolution (cf. ta spec initiale)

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