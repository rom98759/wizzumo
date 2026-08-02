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

Va sur `http://localhost:3000/admin.html` pour créer, éditer ou supprimer des quiz visuellement — plus besoin d'éditer le JSON à la main (mais tu peux toujours le faire, voir plus bas).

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
│   ├── host.html / index.html / admin.html
│   ├── js/host.js / player.js / admin.js
│   └── css/style.css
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

- Thèmes visuels et musique d'ambiance personnalisables
- Vidéo intégrée et bibliothèque de médias (GIF, images libres de droit) en direct
- Types de question supplémentaires : curseur, échelle, question ouverte, puzzle
- Mode Team Battle / Rapid Fire / Mystery Mode
- Base de données (SQLite) au lieu de fichiers JSON, pour un historique plus riche
