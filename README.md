# Kahoot Local

Jeu de quiz pour soirées entre amis ou en famille, libre et auto-hébergé : la question s'affiche sur la TV,
chacun répond depuis son téléphone. Pas de compte, pas de cloud, pas de pub : tout tourne sur ta machine,
sur ton Wi-Fi.

| TV | Téléphone | Correction |
| --- | --- | --- |
| ![Question sur la TV](docs/screenshots/tv-question.png) | ![Réponse sur le téléphone](docs/screenshots/phone-answer.png) | ![Correction avec répartition des votes](docs/screenshots/tv-reveal.png) |

![Éditeur de quiz façon diaporama](docs/screenshots/editor.png)

**Statut** : jouable de bout en bout (simulé jusqu'à 300 joueurs) ; interface en français uniquement.

- 11 types de questions : quiz (2 à 6 réponses, simple ou multiple), vrai/faux, sondage, curseur,
  réponse libre, remettre dans l'ordre, nuage de mots, échelle (1-5 ou NPS 0-10), épingle sur une carte
  ou une photo, remue-méninges (idées puis vote), diapo de contenu.
- Solo ou en équipes ; reprise automatique si un téléphone se déconnecte.
- Correction avec la répartition anonyme des votes, classement animé, petites phrases drôles, podium et trophées.
- 14 thèmes (neutre, Plateau télé, Kermesse, Copie corrigée, Stickers, Entreprise, Tableau, Trousse, Noël,
  Anniversaire, Nouvel an, Halloween, Boîte, Arcade) : chacun a ses couleurs, sa police et son décor.
- Animation au clavier, à la souris ou depuis une télécommande sur téléphone.
- Éditeur de quiz façon Google Slides (`/admin`) : tu écris directement sur la vraie diapo, avec le thème du
  quiz, aperçu TV ou téléphone ; import/export JSON, historique.
- Interface claire ou sombre (bouton soleil/lune) ; le thème du quiz ne s'applique qu'en jeu.
- Génération de quiz par une IA (Claude Code, Claude Desktop…) via un serveur MCP (`mcp/`).
- Musique de fond instrumentale (domaine public, CC0), coupable à tout moment ; effets sonores synthétisés dans le navigateur.

## Démarrer (Docker)

```bash
cp .env.example .env && chmod 600 .env   # facultatif : mot de passe, adresse publique…
docker compose up -d --build
```

Ouvre `http://<ip-de-la-machine>:3000/host` sur l'ordinateur branché à la TV. Les quiz, médias et
l'historique sont gardés dans `./data`.

Sans Docker : Node.js 24, puis `npm install && npm run build && npm start`.

**Adresse des joueurs trouvée toute seule (Linux)** : dans Docker, le conteneur ne voit pas l'adresse Wi-Fi
du PC. Ajoute `COMPOSE_FILE=compose.yaml:compose.lan.yaml` dans `.env` : le conteneur partage alors le réseau
du PC. Le pare-feu du PC s'applique désormais au jeu ; autorise le port depuis le réseau local, par exemple
`sudo ufw allow from 192.168.1.0/24 to any port 3000 proto tcp`. À ne pas utiliser sur un serveur derrière un proxy.

## Jouer

1. **TV** : `/host` → « Lancer ce quiz » (ou « Jouer » depuis `/admin`). Une petite fenêtre demande les options :
   mélanger les questions (les diapos « Garder à sa place » restent à leur numéro), anonyme (pas de classement entre les questions), en équipes. La salle d'attente
   n'affiche ensuite que le QR code, le code à 6 chiffres et les joueurs.
2. **Joueurs** : même Wi-Fi, ils scannent le QR code (ou tapent l'adresse et le code), choisissent un pseudo
   et un personnage (un animal ou un monstre avec chapeau, lunettes et objet, ou un dessin au doigt sur le téléphone).
3. **Équipes** (si choisi) : création, mélange et retrait d'équipes dans la salle d'attente.
4. **Animer** :
   - clavier : `Espace`/`Entrée` = suivant, `P` = pause, `M` = son, `F` = plein écran (les boutons du bas s'effacent pendant la partie et reviennent quand la souris bouge) ;
   - ou les boutons à l'écran ;
   - ou la **télécommande**, depuis ton téléphone :
     - **lancer depuis le téléphone** : laisse la TV sur `/host` (elle affiche son petit nom, ex. `K7P2`), puis
       sur le téléphone `/admin` → « Jouer » → « Sur la TV K7P2 » : la partie démarre sur la TV et le téléphone
       devient la télécommande ;
     - **reprendre une partie déjà lancée** : le bandeau « Piloter depuis ce téléphone » en haut de `/admin` ;
     - à l'écran : gros bouton « Suivant » sous le pouce, minuteur, pause, son, **réponses en direct** (votes,
       bonne réponse marquée, qui a répondu ; la TV ne les montre qu'à la correction), classement, question suivante.

Si le QR code des joueurs pointe vers une mauvaise adresse (Docker, plusieurs cartes réseau), clique
« Modifier l'adresse » dans la salle d'attente : elle est gardée sur cette TV pour les parties suivantes
(« Adresse automatique » revient à la détection). Ou fixe `PUBLIC_URL` une fois pour toutes.

## Configuration (`.env`)

| Variable | Rôle |
| --- | --- |
| `ADMIN_PASSWORD` | Protège `/host`, `/admin` et l'API des quiz. Vide = ouvert à tout le réseau. |
| `SESSION_SECRET` | Signe le cookie de session (`openssl rand -hex 32`). Vide = reconnexion après chaque redémarrage. |
| `PUBLIC_URL` | Adresse des joueurs (ex. `https://quiz.exemple.org`). Vide = détectée. |
| `TRUST_PROXY` | Nombre de reverse proxys devant le serveur (`1` derrière Nginx Proxy Manager). |
| `PORT`, `HOST_BIND` | Port et adresse d'écoute côté hôte (`HOST_BIND=127.0.0.1` derrière un proxy). |

### Sur un serveur, derrière un reverse proxy

`HOST_BIND=127.0.0.1`, `TRUST_PROXY=1`, `PUBLIC_URL=https://…`, un `ADMIN_PASSWORD` et un `SESSION_SECRET`.
Active le support WebSocket du proxy. Docker contourne ufw : n'expose pas le port sur `0.0.0.0`.

## Écrire un quiz

Ouvre `/admin` (même mot de passe que `/host` s'il y en a un) :

- **Mes quiz** : créer, modifier, dupliquer, supprimer, exporter en JSON, importer un fichier JSON,
  et « Jouer » pour lancer directement la partie sur la TV.
- **Éditeur** en diaporama : vignettes à gauche (glisser pour réordonner), la vraie diapo au centre où tu
  écris directement, réglages à droite (type, temps, points, média) ; panneaux repliables, aperçu TV ou
  téléphone, `Ctrl+Z` / `Ctrl+Maj+Z`. Le bouton « N problèmes » liste ce qui manque et mène au champ.
  Enregistrement automatique (une diapo encore vide n'est pas enregistrée et ne bloque pas le reste) ;
  si un autre onglet a enregistré entre-temps, tu choisis quelle version garder.
- **Médias** : image, vidéo (MP4/WebM), son (MP3/OGG/WAV/M4A, pour un blind test) ou lien YouTube, en taille
  normale, grande ou plein écran, avec un début d'extrait en secondes. La TV lance vidéo et son toute seule ;
  si le navigateur refuse le son avant qu'on ait touché la TV, un bouton « Activer le son » apparaît.
  YouTube demande internet sur la TV. Derrière un proxy, autoriser des envois jusqu'à 200 Mo.
- **Résultats de fin** : depuis le podium (bouton, Espace ou télécommande), une grille joueurs × questions avec des titres drôles ;
  un clic sur une question montre ce que chaque joueur a répondu, puis question suivante / précédente / vue d'ensemble.
- **Historique** des 100 dernières parties terminées.

Un quiz reste un simple fichier JSON dans `data/quizzes/`, modifiable à la main (relu à chaque partie,
pas besoin de redémarrer). Exemple complet : `examples/demo-tous-les-types.json`.

```json
{
  "title": "Culture générale",
  "theme": "plateau",
  "questions": [
    { "type": "quiz", "question": "Quel animal dort jusqu'à 22 h par jour ?",
      "options": ["Le koala", "Le dauphin"], "correct": [0], "timeLimit": 20 },
    { "type": "true_false", "question": "Un escargot peut dormir trois ans.", "correct": 0 },
    { "type": "slider", "question": "Inauguration de la tour Eiffel ?",
      "min": 1850, "max": 1950, "step": 1, "correct": 1889, "margin": 10 },
    { "type": "open", "question": "Planète la plus proche du Soleil ?", "accepted": ["Mercure"] },
    { "type": "order", "question": "Du plus petit au plus grand :", "items": ["Fourmi", "Chat", "Girafe"] },
    { "type": "poll", "question": "La raclette, c'est :", "options": ["Un plat", "Une religion"] },
    { "type": "content", "title": "Pause", "body": "On souffle." }
  ]
}
```

Champs facultatifs par question : `timeLimit` et `readTime` (secondes), `points` (0, 1 ou 2),
`media` (`{ "type": "image" | "video" | "audio" | "youtube", "url": "…", "size": "normal" | "large" | "full", "start": 0 }`), `shuffleAnswers`, `allowMultiple` (sondage), `keepPlace` (ne pas déplacer si on mélange). Thèmes :
`neutre`, `plateau`, `kermesse`, `copie`, `stickers`, `entreprise`, `tableau`, `trousse`, `noel`, `anniversaire`,
`nouvelan`, `halloween`, `boite`, `arcade`. Un fichier invalide est ignoré ; pour savoir
pourquoi, envoie-le à `POST /api/quizzes/import`, qui répond avec les erreurs en français.

## Générer des quiz avec une IA (MCP)

`mcp/` est un serveur MCP (stdio) qui donne à un assistant IA cinq outils : `list_quizzes`, `get_quiz`,
`create_quiz`, `update_quiz`, `delete_quiz`. Il passe par l'API du jeu : le serveur Kahoot Local doit
tourner (Docker ou `npm start`). L'IA reçoit le format des 11 types ; si un quiz est invalide, elle reçoit
la liste des erreurs et se corrige.

```bash
nvm use 24 && cd mcp && npm install
# Claude Code (Node 24 en chemin absolu : le client lance le serveur sans ton shell nvm)
claude mcp add kahoot -e KAHOOT_URL=http://localhost:3000 -- "$(nvm which 24)" "$PWD/src/index.ts"
```

| Variable | Rôle |
| --- | --- |
| `KAHOOT_URL` | Adresse du serveur Kahoot Local (défaut `http://localhost:3000`). |
| `KAHOOT_PASSWORD_FILE` | Fichier (chmod 600) contenant `ADMIN_PASSWORD`, si le serveur en a un. |
| `KAHOOT_PASSWORD` | Même chose en clair dans la config du client : à éviter, préfère le fichier. |

Ensuite, demande par exemple : « Crée un quiz de 10 questions sur les années 90, types variés, ton drôle ».
L'IA renvoie le lien pour le jouer (`/host?quiz=…`) et celui pour le retoucher dans l'éditeur.

## Développement

```bash
npm install
npm test            # moteur, stockage, API, sockets, écrans (logique), simulation de 100 bots
npm run check       # types (serveur + web)
npm run dev:web     # front Vite avec rechargement (serveur : npm start à côté)
npm run build       # front → public/
npm run size        # budget du bundle joueur (≤ 100 KB gzip)
npm run e2e         # vraie partie : serveur, Chrome headless TV + téléphone, bots ; captures dans e2e-shots/
npm run sim -- --players 200 [--teams]
```

TypeScript exécuté nativement par Node 24 côté serveur ; React + Vite côté web (`web/`).
Le design (tokens, thèmes, choix validés) est décrit dans `DESIGN.md`.

## Stack

- **Serveur** : Node.js 24 (TypeScript exécuté nativement), Express, Socket.IO ; aucune base de données
  (parties en mémoire, quiz et historique en fichiers JSON).
- **Front** : une seule app React 18 + Vite (TV, téléphone, télécommande, éditeur), CSS Modules et tokens,
  dnd-kit pour l'éditeur ; bundle joueur < 100 Ko gzip.
- **IA** : serveur MCP avec le SDK officiel (`mcp/`).
- **Tests** : `node --test` (moteur, API, sockets, simulation de 100 bots) et une vraie partie dans Chrome headless.

## Développer

```bash
nvm use 24 && npm install
npm test && npm run check   # tests + types
npm run dev:web             # front Vite (avec `npm start` à côté pour le serveur)
```

`npm run e2e` joue une vraie partie (TV + téléphone + bots) et enregistre des captures dans `e2e-shots/` ;
`npm run sim -- --players 300` simule une grosse partie.

## Licence

MIT, voir [LICENSE](LICENSE).

## Crédits

Personnages (`web/public/avatars/`) : images du projet [Noto Emoji](https://github.com/googlefonts/noto-emoji) de Google, licence Apache 2.0 (texte dans le dossier).

Cartes de la question « épingle » (`web/public/maps/`) : contours de [Natural Earth](https://www.naturalearthdata.com)
(domaine public) via [world-atlas](https://github.com/topojson/world-atlas) (licence ISC), dessinées par `scripts/build-maps.ts`.

Musique de fond : 18 morceaux instrumentaux en **CC0** (domaine public), trouvés sur [OpenGameArt](https://opengameart.org),
volumes égalisés et réencodés en Ogg Vorbis (`web/public/music/`, liste dans `shared/music.ts`). Merci à leurs auteurs :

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
