# Wizzumo

Jeu de quiz pour les soirées entre amis ou en famille, libre et auto-hébergé : la question s'affiche sur la
TV, chacun répond depuis son téléphone. Pas de compte, pas de cloud, pas de pub : tout tourne sur ta machine.

| TV | Téléphone | Correction |
| --- | --- | --- |
| ![Question sur la TV](docs/screenshots/tv-question.png) | ![Réponse sur le téléphone](docs/screenshots/phone-answer.png) | ![Correction d'une question épingle](docs/screenshots/tv-reveal.png) |

| Podium | Résultats de fin |
| --- | --- |
| ![Podium avec trophées](docs/screenshots/tv-podium.png) | ![Grille joueurs × questions](docs/screenshots/tv-results.png) |

![Éditeur de quiz façon diaporama](docs/screenshots/editor.png)

![Historique : une partie de 200 joueurs revue question par question](docs/screenshots/history.png)

**Statut** : jouable de bout en bout (simulé jusqu'à 300 joueurs), en service sur un VPS ; interface en
français uniquement.

## Ce qu'il sait faire

- **11 types de questions** : quiz (2 à 6 réponses, une ou plusieurs bonnes), vrai/faux, sondage, curseur,
  réponse libre (fautes de frappe tolérées), remettre dans l'ordre, nuage de mots, échelle (1-5 ou NPS),
  épingle sur une carte ou une photo, remue-méninges (idées puis vote), diapo d'information.
- **En partie** : solo ou en équipes, reprise si un téléphone se déconnecte, réactions emoji, petites phrases
  drôles à la correction, podium avec confettis et trophées, puis une grille de résultats question par question.
- **Animation** au clavier (`Espace`, `P`, `M`, `F`), à la souris ou depuis une télécommande sur téléphone
  (réponses en direct, pause, défilement automatique).
- **Joueurs** : un personnage déguisé (25 animaux et monstres, chapeaux, accessoires) ou un dessin au doigt.
- **Éditeur** façon Google Slides (`/admin`) : tu écris sur la vraie diapo, aperçu TV ou téléphone, images,
  vidéos, sons et YouTube, import/export JSON.
- **Dossiers** : range les quiz de « Mes quiz » par soirée, thème ou classe, et filtre d'un clic.
- **Historique** : chaque partie jouée se revoit dans `/admin` (qui a eu juste ou faux à chaque question,
  réponses regroupées, suivre un joueur).
- **16 thèmes** (Plateau télé, Copie corrigée, Noël, Halloween, Arcade…) avec leurs couleurs, police et décor ;
  musique de fond CC0.
- **Quiz écrits par une IA** (Claude Code, Claude Desktop…) grâce au serveur MCP de `mcp/`.

## Démarrer (Docker)

```bash
cp .env.example .env && chmod 600 .env   # facultatif : mot de passe, adresse publique…
docker compose up -d --build
# puis ouvre http://<ip-de-la-machine>:3000/host sur l'ordinateur branché à la TV
```

Sans Docker : Node.js 24, puis `npm install && npm run build && npm start`.
Les quiz, médias et l'historique sont gardés dans `./data`.

**Adresse des joueurs (Linux)** : dans Docker, le conteneur ne voit pas l'adresse Wi-Fi du PC. Ajoute
`COMPOSE_FILE=compose.yaml:compose.lan.yaml` dans `.env` pour qu'il partage le réseau du PC, et autorise le
port depuis le réseau local (`sudo ufw allow from 192.168.1.0/24 to any port 3000 proto tcp`). Sinon, fixe
`PUBLIC_URL` ou corrige l'adresse dans la salle d'attente (« Modifier l'adresse »).

## Jouer

1. **TV** : `/host` → « Lancer ce quiz » (ou « Jouer » depuis `/admin`). Options : questions dans le désordre,
   anonyme (pas de classement entre les questions), en équipes, défilement automatique.
2. **Joueurs** : ils scannent le QR code (ou tapent l'adresse et le code à 6 chiffres), choisissent un pseudo
   et un personnage.
3. **Animer** : `Espace` = suivant, `P` = pause, `M` = son, `F` = plein écran. Pour piloter depuis un
   téléphone : laisse la TV sur `/host` (elle affiche son petit nom), puis sur le téléphone `/admin` →
   « Jouer » → « Lancer sur la TV … » ; une partie déjà lancée se reprend depuis « Parties en cours ».

## Configuration (`.env`)

| Variable | Rôle |
| --- | --- |
| `ADMIN_PASSWORD` | Protège `/host`, `/admin` et l'API des quiz. Vide = ouvert à tout le réseau. |
| `SESSION_SECRET` | Signe le cookie de session (`openssl rand -hex 32`). Vide = reconnexion après chaque redémarrage. |
| `PUBLIC_URL` | Adresse donnée aux joueurs (ex. `https://quiz.exemple.org`). Vide = détectée. |
| `TRUST_PROXY` | Nombre de reverse proxys devant le serveur (`1` derrière Nginx Proxy Manager). |
| `PORT`, `HOST_BIND` | Port et adresse d'écoute côté hôte (`HOST_BIND=127.0.0.1` derrière un proxy). |

Sur un serveur : `HOST_BIND=127.0.0.1`, `TRUST_PROXY`, `PUBLIC_URL`, un mot de passe et un secret, le support
WebSocket activé sur le proxy et des envois jusqu'à 200 Mo (vidéos). Docker contourne ufw : n'expose pas le
port sur `0.0.0.0`. Exemple : `compose.vps.yaml` (conteneur en lecture seule, sans capacités).

## Écrire un quiz

Dans `/admin`, ou à la main : un quiz est un fichier JSON dans `data/quizzes/`, relu à chaque partie et
vérifié par le même validateur que l'éditeur. Exemple complet de tous les types :
[`examples/demo-tous-les-types.json`](examples/demo-tous-les-types.json).

```json
{
  "title": "Culture générale",
  "theme": "plateau",
  "questions": [
    { "type": "quiz", "question": "Quel animal dort jusqu'à 22 h par jour ?",
      "options": ["Le koala", "Le dauphin"], "correct": [0], "timeLimit": 20 },
    { "type": "slider", "question": "Inauguration de la tour Eiffel ?",
      "min": 1850, "max": 1950, "step": 1, "correct": 1889, "margin": 10 },
    { "type": "open", "question": "Planète la plus proche du Soleil ?", "accepted": ["Mercure"] }
  ]
}
```

Un fichier invalide est ignoré ; `POST /api/quizzes/import` répond avec la liste des erreurs, en français.

## Générer des quiz avec une IA (MCP)

`mcp/` est un serveur MCP (stdio) qui donne à un assistant cinq outils (`list_quizzes`, `get_quiz`,
`create_quiz`, `update_quiz`, `delete_quiz`) en passant par l'API du jeu. Si un quiz est invalide, l'IA
reçoit les erreurs et se corrige.

```bash
nvm use 24 && cd mcp && npm install
claude mcp add wizzumo -e WIZZUMO_URL=http://localhost:3000 -- "$(nvm which 24)" "$PWD/src/index.ts"
```

Mot de passe admin : `WIZZUMO_PASSWORD_FILE` (fichier en chmod 600) plutôt que `WIZZUMO_PASSWORD` en clair.
Ensuite : « Crée un quiz de 10 questions sur les années 90, types variés, ton drôle ».

## Stack

- **Serveur** : Node.js 24 (TypeScript exécuté nativement), Express, Socket.IO ; pas de base de données
  (parties en mémoire, quiz et historique en JSON). Moteur de jeu pur, sans I/O, testé avec une horloge simulée.
- **Front** : une seule app React 18 + Vite pour la TV, le téléphone, la télécommande et l'éditeur ;
  CSS Modules et tokens ; bundle joueur sous 100 Ko gzip, vérifié par `npm run size`.
- **IA** : serveur MCP avec le SDK officiel.

## Développer

```bash
nvm use 24 && npm install
npm test && npm run check   # plus de 500 tests (moteur, API, sockets, 100 bots) + types
npm run dev:web             # front Vite, avec `npm start` à côté pour le serveur
npm run e2e                 # vraie partie : Chrome headless TV + téléphone + bots, captures dans e2e-shots/
npm run sim -- --players 300 [--teams]
```

Le design (tokens, thèmes, choix validés et refusés) est décrit dans [`DESIGN.md`](DESIGN.md).

## Licence et crédits

Code sous licence MIT, voir [LICENSE](LICENSE). Personnages (`web/public/avatars/`) dessinés pour le projet,
même licence.

Cartes de la question épingle (`web/public/maps/`) : contours de [Natural Earth](https://www.naturalearthdata.com)
(domaine public) via [world-atlas](https://github.com/topojson/world-atlas) (licence ISC), dessinées par
`scripts/build-maps.ts`.

Musique de fond : 18 morceaux instrumentaux en **CC0** (domaine public) trouvés sur
[OpenGameArt](https://opengameart.org), volumes égalisés et réencodés en Ogg Vorbis (`web/public/music/`,
liste dans `shared/music.ts`). Merci à leurs auteurs :

- *Apple Cider* : Zane Little Music
- *Bossa Nova* : Joth
- *Bossa Shop Theme, in Low-Fi and HD* : SpringySpringo
- *Bossa Town* : KarateStudios
- *Chill Main Menu music* : HaelDB
- *Cozy Puzzle In-Game 1* : MintoDog
- *Enchanted Tiki 86* : cynicmusic
- *Feel good island* : HaelDB
- *FreeJazz Medley Loop* : sauer2
- *Funky Disco Beats to Boogie/Woogie to* : Fupi
- *Funky Hip Hop Lofi Jam* : omfgdude
- *Gumdrop's Rose-Cheeked Countenance* : Spring Spring
- *Happy Clappy Loop* : OwlishMedia
- *Happy Loop* : wipics
- *Mad Bossa* : Spring Spring
- *Shop Theme* : CleytonKauffman
- *Two Left Socks* : congusbongus
- *Which Brand Of Mustard Shall I Buy* : congusbongus
