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
│   └── quizzes.json     # Tes quiz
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

- Import/export JSON/CSV des quiz depuis l'interface (pas encore d'UI d'admin, édition directe du JSON pour l'instant)
- Modes de jeu additionnels (Team Battle, Rapid Fire, Mystery Mode)
- Questions avec image/audio (le format JSON le permettrait facilement en ajoutant un champ `media`)
- Persistance SQLite pour un historique de parties multi-sessions
- QR code généré automatiquement pour rejoindre plus vite depuis mobile
