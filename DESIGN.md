# DESIGN.md — Wizzumo

Source de vérité visuelle du projet. Règles générales : `~/.claude/rules/design-ui.md`.
Toute valeur ci-dessous existe en variable CSS ; aucun composant n'utilise de valeur en dur.

## Direction retenue
- Nom : thèmes interchangeables sur une mise en page commune
- Intention : soirée quiz entre amis/famille ; écran TV lisible de loin, téléphone en une main ;
  drôle au moment du reveal et du classement.
- Idée signature : la petite phrase drôle géante, mot-clé en accent (reveal + classement)
- Type d'UI : mixte (écran de jeu TV + appli téléphone + admin)
- Principe : la mise en page et les composants sont communs ; un thème = un jeu de tokens
  (couleurs, polices, rayons, ombres) + quelques décors optionnels propres au thème.
  Thème par défaut : **neutre**. Le thème se choisit par quiz (et changeable avant la partie).
- Personnalisation (décidé 2026-11-27) : thèmes prêts + retouches par quiz (couleur d'accent,
  logo / image de fond, ton des petites phrases). Pas d'éditeur libre : lisibilité et contrastes
  garantis par le thème. Nouveaux thèmes ajoutés plus tard, conçus ensemble (un thème = un fichier
  de tokens), pas par l'utilisateur final.

## Parcours /directions
- Ambiance (`design/01-ambiance.html`) : gardé **Plateau télé** (Bungee, bleu roi/or/rouge),
  **Kermesse** (Alfa Slab One, kraft/tomate/moutarde), **Copie corrigée** (Caveat, Seyès, stylo
  Bic, annotations rouges), **Stickers** (Rubik Mono One, contours noirs, ombres dures) — comme
  thèmes au choix. Demandé en plus : un thème **neutre simple** par défaut.
  En réserve : **Tabloïd** (Anton, une à scandale) — pas convaincu ; pourrait revenir comme
  ton des petites phrases plutôt que comme thème visuel.
- Ingrédients (`design/02-ingredients.html`) — thème neutre, choisi par Claude (« aucune idée, tout
  est beau ») : police **Lexend** (lisibilité TV) · palette **Papier & encre** (crème/corail, réponses
  corail / bleu-vert / moutarde / prune, chacune avec une forme ▲ ◆ ● ■). Non retenus mais réutilisables
  pour de futurs thèmes : Fredoka+Nunito Sans, Archivo large, Gabarito ; palettes Ardoise, Sable &
  forêt, Crème & cerise.
- Mise en page (`design/03-mise-en-page.html`) : **A · Scène centrale** pour TV et téléphone — question
  en gros, réponses en grille 2×2 avec forme, barre de temps ; lobby : QR + code à gauche, joueurs à
  droite. Téléphone : tuiles à formes pour quiz/sondage, et un écran dédié par type de question
  (vrai/faux, choix multiple, curseur, réponse libre, classement). Refusé : B (colonne permanente),
  C (affiche plein écran).

- Assemblage (`design/04-assemblage.html`) : validé tel quel → **thème neutre par défaut**.

## Tokens — thème neutre « Papier & encre » (défaut)
Source : `design/04-assemblage.html`. Les autres thèmes redéfinissent les mêmes variables.

```css
:root {
  --bg: oklch(0.975 0.008 80);
  --surface: oklch(0.945 0.011 80);
  --surface-2: oklch(0.91 0.014 80);
  --border: oklch(0.86 0.014 80);
  --text: oklch(0.24 0.02 60);
  --text-2: oklch(0.44 0.02 60);
  --text-3: oklch(0.56 0.018 60);
  --accent: oklch(0.58 0.19 35);
  --accent-hover: oklch(0.53 0.19 35);
  --accent-press: oklch(0.48 0.18 35);
  --accent-fg: oklch(0.99 0.01 80);
  --success: oklch(0.52 0.13 150);
  --success-soft: oklch(0.93 0.05 150);
  --danger: oklch(0.52 0.19 25);
  --danger-soft: oklch(0.94 0.04 25);
  --ans-1: oklch(0.58 0.19 35);  --on-ans-1: oklch(0.99 0.01 80);
  --ans-2: oklch(0.5 0.1 200);   --on-ans-2: oklch(0.99 0.01 80);
  --ans-3: oklch(0.76 0.14 80);  --on-ans-3: oklch(0.24 0.03 70);
  --ans-4: oklch(0.44 0.12 330); --on-ans-4: oklch(0.99 0.01 80);
  --focus: oklch(0.45 0.15 250);

  --font: "Lexend", system-ui, sans-serif;
  /* ratio 1.25 */
  --step--1: 0.8rem; --step-0: 1rem; --step-1: 1.25rem; --step-2: 1.5625rem; --step-3: 1.953rem;
  --step-4: 2.441rem; --step-5: 3.052rem; --step-6: 3.815rem; --step-7: 4.768rem;

  --space-1: 4px; --space-2: 8px; --space-3: 12px; --space-4: 16px; --space-5: 24px;
  --space-6: 32px; --space-7: 48px; --space-8: 64px; --space-9: 96px;
  --radius-sm: 4px; --radius-md: 8px; --radius-lg: 12px; --radius-pill: 999px;
  --shadow-1: 0 1px 2px oklch(0.3 0.03 60 / 0.08), 0 2px 8px oklch(0.3 0.03 60 / 0.06);
  --dur-fast: 120ms; --dur-base: 220ms;
  --ease-out: cubic-bezier(0.2, 0, 0, 1); --ease-in: cubic-bezier(0.4, 0, 1, 1);
}

@media (prefers-color-scheme: dark) { :root {
  --bg: oklch(0.21 0.012 60); --surface: oklch(0.26 0.014 60); --surface-2: oklch(0.31 0.016 60); --border: oklch(0.36 0.016 60);
  --text: oklch(0.94 0.01 80); --text-2: oklch(0.77 0.015 70); --text-3: oklch(0.64 0.015 70);
  --accent: oklch(0.7 0.16 40); --accent-hover: oklch(0.75 0.15 40); --accent-press: oklch(0.66 0.16 40); --accent-fg: oklch(0.2 0.03 40);
  --success: oklch(0.74 0.14 150); --success-soft: oklch(0.32 0.05 150); --danger: oklch(0.72 0.15 25); --danger-soft: oklch(0.33 0.06 25);
  --ans-1: oklch(0.68 0.17 35); --on-ans-1: oklch(0.18 0.02 60); --ans-2: oklch(0.64 0.1 200); --on-ans-2: oklch(0.18 0.02 60);
  --ans-3: oklch(0.79 0.13 80); --on-ans-3: oklch(0.18 0.02 60); --ans-4: oklch(0.62 0.13 330); --on-ans-4: oklch(0.18 0.02 60);
  --focus: oklch(0.8 0.12 250);
} }
```

## Composants clés (validés à l'étape 4)
- TV 16:9 : marges 48/64px ; question `--step-6` 800 ; réponses 96px de haut, forme ▲ ◆ ● ■ + couleur ;
  minuteur en barre + secondes ; correction = mauvaises réponses à 32 % d'opacité, bonne entourée `--success`.
- **Signature** : la petite phrase drôle en `--step-4` 800 avec le mot-clé en `--accent` (reveal,
  classement). Chaque thème la garde, avec son propre ton.
- Classement : lignes 80px, rang, avatar, nom, points tabulaires, variation ▲/▼ (`--success`/`--danger`).
- Podium : 3 marches (1re en accent), places 4 à 8 en une ligne dessous, puis une rangée « Trophées » en cartes
  (pas alignée sur les marches : sinon on lisait le trophée comme celui du joueur au-dessus).
- Téléphone : quiz/sondage = 4 tuiles à forme sans texte (question lue sur la TV) ; multi = tuiles
  à bascule + « Valider N réponses » ; vrai/faux = 2 grandes tuiles ; curseur = valeur géante ;
  libre = champ texte ; ordre = liste avec flèches ↑↓ 44px.
  Refait 2026-11-29, piste **A · Manette** choisie telle quelle (B « Carnet » refusée) : tuiles presque bord à bord (8 px),
  `--radius-xl`, lèvre sombre `--press-shade` qui s'écrase au toucher, formes 64 px ; minuteur en anneau ; curseur = valeur
  sur pavé accent, piste épaisse, pouce en anneau, boutons −/+ pas ; « Valider » sombre (`--text`) ; résultat plein écran
  `--success` / `--danger` / `--ans-3` (pas loin), texte `--bg`, pastille ✓/✕, +points géants, pastilles série et place ▲▼,
  petite phrase comparée au salon. Le choix « question / formes seules » se fait seulement dans la salle d'attente.
- Sons (2026-11-29, révisé) : plus aucun bip ni jingle (jugés insupportables) ; à la place une playlist de musiques instrumentales
  CC0 en fond sur la TV, coupée en fondu quand la diapo a sa propre vidéo / son / YouTube. Contrôles : icône note (on/off) +
  « suivant » à côté du son sur la TV (touche N), titre affiché 6 s au début d'un morceau ; même chose dans les réglages de la télécommande.
- Échelle 1–5 / NPS (2026-11-29, piste **A · Barres et moyenne** choisie, B « une pastille par joueur » refusée) : TV = une barre par
  note (la plus donnée en accent), mots des extrémités dessous, carte à droite avec la moyenne géante « 3,8 / 5 » ou le score NPS signé
  (vert si > 0, rouge si < 0) et les trois groupes ; en 0–10 barres rouge (0–6) / gris `--text-3` (7–8) / vert (9–10). Téléphone :
  une grosse touche par note, envoi au toucher (5 en haut ; pavé 4 × 3 en 0–10, mots des extrémités sous le pavé).
- Remue-méninges (2026-11-29, **vue 1 · mur libre** choisie, tableau regroupé en tas refusé ; premier jet « liste de cartes / une carte à la fois » refusé : « vrais post-it ») :
  de vrais post-it carrés, un peu inclinés, aux couleurs de réponses du thème (`ansVars`, jamais de couleur en dur), posés sur une grille centrée
  qui se resserre avec le nombre d'idées (`host/wall.ts`, 24 au plus) ; le dernier arrivé a un liseré. Vote = pastilles (disque `--text` cerclé `--bg`) invisibles pendant le vote,
  collées une à une à la correction (les moins votées d'abord), la ou les plus votées avancent en grand ; auteurs cachés par défaut (avatars en coin de post-it
  quand la télécommande les montre). Téléphone : champ des idées (comme le nuage) puis liste de post-it à toucher, barre « Valider » collée en bas.
- Épingle sur carte / image (2026-11-29, piste **B · du plus loin au plus près** choisie pour la TV et le téléphone ; cartes intégrées, OpenStreetMap plus tard) :
  TV = carte qui garde ses proportions, épingles (avatars) qui tombent du plus loin au plus près en 3 s avec liste des distances à droite, puis cercle vert,
  nom de l'endroit et gagnant ; téléphone = mire fixe au centre, la carte glisse dessous, +/− ou deux doigts pour zoomer, bouton « Ici ! ».
- Résultats de fin (2026-11-29) : les questions d'avis (sondage, nuage, échelle) sont des pages du défilement avec leur décompte
  anonyme, jamais des colonnes de la grille ; liste des joueurs sur une ligne dès 6, deux colonnes dès 9 (la TV ne défile pas).
- Avatars : émojis pour l'instant (contenu, pas icône d'UI) ; personnalisation plus tard.
- Thèmes (étape 5, 2026-11-28) : un fichier `web/src/ui/themes/<id>.css` redéfinit tous les tokens couleur
  + `--font-display` (titres seulement, corps en Lexend), `--display-scale`, `--tile-border`, `--tile-shadow`,
  `--page-image`/`--page-size` (décor). Police chargée à la demande. Contrastes vérifiés par `tests/web/themes.test.ts`.
  Plateau télé (Bungee, bleu roi/or), Kermesse (Alfa Slab One, kraft/tomate, tuiles pointillées),
  Copie corrigée (Caveat, Seyès, encre bleue/stylo rouge), Stickers (Rubik Mono One, contours + ombres dures).
- Écrans TV de jeu (validés 2026-11-28) : pas de classement à côté de la question ni de la correction ;
  un écran classement séparé après chaque question notée, réglable (« Classement après chaque question »,
  salle d'attente et télécommande, modifiable en cours de partie) ; correction = histogramme vertical anonyme
  des votes au-dessus des tuiles ; la petite phrase vit en haut de l'écran classement, et en petit en bas
  de la correction seulement quand aucun classement ne suit (réglage coupé, sondage, dernière question) ;
  classement = « +N » gagnés, score qui défile, lignes qui montent/descendent.

- Éditeur `/admin` (refait 2026-11-28) : **A · Google Slides** — vignettes = vrais rendus (glisser pour
  réordonner, contour rouge + nombre de problèmes), au centre la vraie diapo TV dans le thème du quiz où l'on
  tape directement (✓ = bonne réponse, × au survol, « + Ajouter une réponse »), bascule TV / Téléphone,
  rail d'icônes à droite (Propriétés, Thèmes, Problèmes, Aide) ouvrant un seul panneau (2026-12-05) : Propriétés en blocs fixes
  (type en grille de vignettes, temps/points/lecture en pastilles), Thèmes groupés
  avec la diapo courante rendue dans chaque thème ; panneau 280–480 px (≤ 35 % de l'écran), par-dessus la scène sous 1100 px, fermable.
  « + Diapo » ajoute une question quiz, le type se change ensuite.
- Interface : clair/sombre suit le système + bouton soleil/lune mémorisé ; le thème du quiz seulement en jeu.

- Refonte des thèmes (2026-12-13, /directions, retour Romain : les 14 thèmes sont « vraiment pas élégants ni beaux »). Diagnostic :
  tuiles plates aux couleurs primaires façon Kahoot, police de titre « déguisée » plaquée sur Lexend, décor qui n'y change rien.
  Ambiance (`design/13-themes-ambiance.html`) : gardés **1 Brasserie** (Fraunces, crème / sapin / bordeaux, tuiles aux couleurs sourdes),
  **3 Risographie** (« beaucoup mieux » ; Anybody large, rose fluo / bleu / jaune, encres décalées), **4 Stade de nuit** (Big Shoulders
  Display, bleu nuit / ambre, bloc de forme coloré à gauche de la tuile), **5 Céramique** (Baloo 2, sable / sauge / pêche / lilas, tuiles en galets).
  Refusés : 2 Affiche (noir + un rouge, réponses sans couleur), 6 Typo brute (vert acide, sans tuiles).
  Portée (Romain : « aide-moi ») → choix de Claude : **base commune refaite** (police du thème aussi dans les tuiles, tuile = vrai
  objet : profondeur, rayon, traitement propre au thème), puis chaque thème existant repassé dedans ; les doublons fusionnés plutôt que gardés.
  Fusion validée (2026-12-13, « parfait ; les noms pas ouf mais ok ») : Stade de nuit remplace Plateau, Brasserie remplace Kermesse,
  Risographie remplace Stickers, Céramique devient le thème par défaut (à la place de Papier & encre) ; École, Entreprise, fêtes, Boîte,
  Arcade restent, refaits sur la base ; vieux quiz redirigés (`LEGACY`). Noms à revoir à la fin.
  **Base en kit** (choisi) : un thème = palette + police + un traitement de tuile pris dans une petite liste commune ; ajouter un thème
  (envie de Romain : thèmes par époque / style) doit tenir en quelques lignes. Personnalisation par quiz : plus tard, sur ce kit.
  Tuiles (`design/14-themes-tuiles.html`) : **les 6 traitements gardés** — A Plein, B Galet, C Bloc, D Encre décalée, E Cadre,
  F Étiquette. Correction (`design/15-themes-correction.html`) : R1 Projecteur, R2 Tampon, R3 Seule en scène refusés — « comme l'actuel,
  déjà bien, on laisse » : la règle actuelle reste (bonne mise en avant, mauvaises grisées mais lisibles). Mise en page : déjà tranchée (Scène centrale).
  Assemblage 1 (`design/16-themes-assemblage.html`, 14 thèmes sur le kit) : **Brasserie = thème par défaut** (pas Céramique) ;
  noms des Classiques à revoir ; Fêtes / Soirée pas convaincants (diagnostic Claude : sans leur décor elles perdent la fête, capitales trop
  petites) → 2 variantes chacune, avec les vrais décors ; demande : **clair ET sombre pour chaque thème** ; tout montrer en aperçu (`design/17-themes-apercu.html`).
  Aperçu (`design/17-themes-apercu.html`, 2026-12-20) — choix de Romain :
  - Noms : Brasserie → **Classique** (défaut), Céramique → **Pastel**, Entreprise → **Sobre**. Les autres gardent leur nom.
  - **Noël** : clair = la V1 sombre (fond rouge, étiquettes, DM Serif Display) ; sombre = la V2 sombre (sapin, paquets à ruban, Abril Fatface).
    Un thème peut donc changer de traitement et de police entre clair et sombre.
  - **Anniversaire** : V1 (ballons, Fredoka) et V2 (confettis imprimés, Bagel Fat One) gardées toutes les deux, clair + sombre → deux thèmes.
  - **Nouvel An** : V2 (cartons Art déco, Limelight) en clair et sombre. **Halloween** : V2 (slime qui coule, Jolly Lodger) en clair et sombre.
  - **Boîte de nuit** → renommée **Disco** ; aucun des deux designs ne convient → à refaire.
  - **Arcade** : V1 (blocs, Pixelify Sans) et V2 (cadres pixel, Silkscreen) → deux thèmes, **Arcade** et **Pixel** ; fond de l'Arcade claire
    (vert Game Boy quadrillé) « bizarre » → à changer.
  - Stade de nuit, Risographie, Copie, Tableau, Trousse : validés tels quels (clair + sombre).
  Disco / Arcade (`design/18-themes-disco-arcade.html`, 2026-12-20) : **Disco = D3 Piste lumineuse** (damier de piste de danse en fond,
  tuiles pleines vives, Bowlby One ; refusés D1 Années 70, D2 Boule à facettes) ; **Arcade claire = A2 Borne crème** (crème + 3 bandes
  rose / bleu / jaune en haut ; refusé A1 gris clair). Anniversaire en deux thèmes : **Anniversaire** (V1 ballons) et **Surprise** (V2 confettis).
  Liste finale (16) : Classique (défaut), Pastel, Stade de nuit, Risographie, Sobre · Copie corrigée, Tableau, Trousse · Noël, Anniversaire,
  Surprise, Nouvel An, Halloween · Disco, Arcade, Pixel.
  Clair / sombre en jeu (2026-12-20) : **choisi avec le thème du quiz** dans l'éditeur (Clair / Sombre, aperçu immédiat), enregistré
  dans le quiz, clair par défaut ; TV et téléphones suivent ce choix. Le bouton soleil/lune reste pour l'interface seulement.

## Refusé (ne pas reproposer)
- Mini classement à côté de la question / de la correction (2026-11-28) : « écran séparé ».
- Arcade néon / pixel : déjà pris par le projet borne-arcade.
- Visages générés (2026-12-01) : pièces assemblées en SVG (5 ambiances, puis personnages en buste) et bibliothèque DiceBear
  refusés : « immonde, pas fun, je n'arrive pas à le voir dans un jeu en famille ». Un avatar seul sur une planche ne parle pas.

## Exceptions à la liste noire (choix assumés)
- (aucune pour l'instant)

## Journal des retours
- 2026-11-28 — refonte éditeur demandée (« horrible et chiant ») : édition directe sur le vrai rendu du jeu
  (thème du quiz), aperçu TV + bascule téléphone, panneaux repliables, « + » ajoute puis on choisit le type.
  Interface clair/sombre : suit le système + bouton mémorisé ; thème du quiz seulement en jeu.
  Télécommande : plus de QR sur la TV → depuis `/admin` sur le téléphone (« Parties en cours » → « Piloter »).
  Maquettes `design/05-editeur-slides.html` → **A · Google Slides** retenu ; B (pellicule + barre flottante) refusé ;
  C (vue tableau façon Sheets) : plus tard.
- 2026-11-28 — éditeur : « A · Diaporama » → retenu.
- 2026-11-28 — écrans TV : « pas de classement sur la question, écran séparé et paramétrable ; parfait sinon » → validé.
- 2026-11-28 — thèmes : « retoucher » → en fait les écrans : phrase « pas en bandeau, plutôt sur l'écran score,
  mieux là-bas » ; « il manque un score à l'écran » → mini top (plus de 3, selon le nombre de joueurs, animé,
  désactivable) ; votes anonymes en barres verticales ; classement animé montées/descentes + points.
- 2026-11-27 — étape 4 : « parfait, ok pour les avatars, c'est le thème neutre par défaut » → validé.
- 2026-11-27 — étape 3 : « A, c'est parfait ; téléphone : voir les différents modes de question » → A partout + écran par type.
- 2026-11-27 — étape 2 : « aucune idée, tout est beau » → Claude choisit Lexend + Papier & encre.
- 2026-11-27 — configurable : « thèmes + retouches ; plus tard ajouter des thèmes ensemble, pas libre » → noté.
- 2026-11-27 — étape 1 : « tout est bien, ajoute un neutre, tout configurable ; le tabloïd pas sûr »
  → système de thèmes : neutre par défaut + 4 thèmes ; tabloïd en réserve.
- 2026-11-28 — Accessibilité : `--text-3` passe à 4.5:1 minimum (testé sur `--bg` et `--surface`, tous thèmes) ;
  `--focus` ≥ 3:1 sur `--bg`. Mauvaises réponses à la correction : plus d'opacité, la tuile perd son
  remplissage (fond `--surface-2`, texte `--text`) et garde sa couleur en cadre. Anneau de focus des tuiles
  joueur = espace `--bg` + anneau `--focus`. Changement d'écran : focus sur le `h1` si le focus est perdu,
  sinon annonce dans une région `role=status`.
- Résultats de fin (2026-11-29, mélange A+B validé par Romain) : grille joueurs × questions (vert juste, moutarde à moitié,
  rose faux, gris pas répondu), « n/total » sous chaque question, titres drôles à droite ; clic sur une question = diapo
  question + bonne réponse + réponse de chaque joueur (plus rapide d'abord), précédente / suivante / vue d'ensemble. Pas de petite phrase.
- Salle d'attente TV (2026-11-29, retour Romain) : tient sur un écran sans défilement (QR et code à la taille de la hauteur) ;
  joueurs à droite en liste qui défile, dernier arrivé en premier, × = exclusion immédiate (pas de confirmation) ;
  en bas à gauche ⚙ (adresse des joueurs, point d'alerte si incertaine) + son + plein écran côte à côte, plus de lien « Modifier l'adresse ».
- Textes longs : `ui/fit.ts` réduit la taille selon la longueur (TV, éditeur, téléphone, résultats).
- Médias (2026-11-29, retour Romain : « derrière le texte, moche ») : variante retenue = mélange auto + libre. Le média prend
  exactement la place libre (plus de hauteur fixe) : au-dessus des réponses (photo/vidéo en largeur), à côté de la question
  (portrait, ou quand la place mesurée l'affiche plus grand), ou en fond avec textes sur cartes. Dans l'éditeur on glisse l'image
  sur une zone (Haut, Gauche, Droite, Fond, Auto) ; placement libre au pixel refusé (casse sur un autre écran). Correction et
  résultats de fin : vignette du média à côté de la question.
- TV 1080p / 4K (2026-11-29) : l'écran entier est agrandi d'un bloc (zoom) au lieu de grossir seulement le texte ; même image qu'en 720p.
- Nuage de mots (2026-11-29) : variante A « nuage classique » retenue (B podium refusé), en plus joli : vrai placement en spirale,
  police d'affichage du thème, mots qui apparaissent du plus cité au moins cité ; couleurs limitées à accent/texte/texte secondaire
  (les couleurs de réponses ne sont pas lisibles en texte sur tous les thèmes).
- Personnalisation des joueurs (2026-11-29, « les deux, bien le faire ») : parcours A + B retenus ensemble. À l'entrée : avatar emoji,
  couleur (8) et « Dessiner » dans le formulaire, aperçu en direct, le dernier choix est gardé sur le téléphone. En salle d'attente :
  « Personnaliser mon personnage » (mêmes choix, la pastille change en direct sur la TV, un trait = une mise à jour). Le dessin se fait au
  doigt sur une zone carrée avec un cercle repère, 6 encres, annuler le dernier trait / tout effacer, jauge d'encre ; il garde son propre papier clair
  (toute encre reste lisible), la couleur du joueur devient un anneau. Pas de gomme (annuler suffit). L'animateur peut remplacer un dessin
  par un emoji (↺ sur la pastille de la TV) et le joueur ne peut plus redessiner. Refusé : image envoyée (poids, modération).
- Mélange et épingle (2026-11-30, demande Romain) : « Mélanger » sort de l'éditeur et reste dans le menu « Lancer » (le choix se fait à chaque partie). Dans l'éditeur, chaque diapo peut être « Garder à sa place si on mélange » : elle reste à son numéro, les autres sont mélangées entre elles. Ordre du quiz par défaut inchangé. Renommé le 2026-12-05 (textes jugés incompréhensibles) : « Réponses dans le désordre » (+ aide), bloc « Ordre des diapos » avec « Ne jamais déplacer cette diapo », « Questions dans le désordre » au lancement.
- Nouveaux thèmes (2026-11-29, « on garde tout ») : 9 ajoutés. Entreprise (sobre, bleu ardoise + un accent turquoise, aucun décor, validé tel quel).
  École : « Tableau » (tableau vert, craie, cadre en bois, étoile / crayon / règle) et « Trousse » (rayures de crayon jaune, feutre épais, ombres dures).
  Fêtes, une par fête, avec décor dessiné + réponses en objets : Noël (guirlande, neige qui tombe, paquets-cadeaux avec ruban), Anniversaire (fanions,
  confettis, ballons), Nouvel An (bleu nuit et or, feux d'artifice, cartons Art déco), Halloween (toiles, chauves-souris, lune, slime).
  Soirée : Boîte de nuit (faisceaux de projecteurs, boule à facettes, néons) et Salle d'arcade (police pixel, grille néon, lignes de balayage).
  Retours de Romain qui ont guidé : « pas assez Noël / fête », « plus sympa et drôle » → décor et objets plutôt que simple changement de couleurs.
  Sur téléphone (< 700 px) le décor se limite à un bandeau en haut pour ne pas gêner le pied de page et les formulaires.
- Avatars déguisés (2026-12-01, « simple, drôle, enfantin : monstres, animaux avec chapeau et accessoires ») : premier jet en emoji Noto + emoji collés = « mouais, pas fan »
  (pièces de dessinateurs différents). Recherche : Kahoot (personnages illustrés dans un seul style, gros yeux ronds, accessoires dessinés pour aller avec), Blooket
  (créatures au style unique, le comique vient du sujet), Mii (traits interchangeables). Retenu : un jeu de personnages dessinés pour le projet, **un seul gabarit de visage**
  (aplats, gros yeux blancs à pupille, joues roses, pas de contour) : 8 animaux, 4 monstres, 9 chapeaux, 4 accessoires de visage, 2 de cou, tous empilables ; pastille de la
  couleur du joueur facultative (Avec / Sans). Téléphone : aperçu, « Au hasard », Avec/Sans, cinq onglets (Animaux, Monstres, Chapeaux, Visage, Cou), « Dessiner », couleur.
  Refusé : visages dessinés façon portrait, DiceBear, emoji Noto habillés ; selfies (A, C) et portrait par un autre joueur (B) laissés pour plus tard, en option « soirée en famille ».
  À compléter : plus d'animaux, des monstres plus fous, des pièces absurdes.
- Avatars, suite (2026-12-01) : animaux et monstres réunis dans un seul onglet « Personnages » (25 tuiles), pièces absurdes ajoutées (chapeaux : cône de chantier, canard en plastique,
  baguette, magicien, pot de fleurs, pizza, pirate, licorne ; visage : faux nez et moustache, masque et tuba, monocle, gros sourcils, langue tirée, bec de canard, cache-œil ;
  cou : cape, bouée, médaille, fraise, grosse chaîne). Le dessin au doigt peut se faire par-dessus le personnage (« Dessiner sur mon personnage », le personnage est dessous et
  reste, on peut le garder sans dessin) et il y a maintenant un curseur de taille du trait (Fin / Moyen / Épais) ; avant, il n'y avait aucun réglage de taille (seule la jauge d'encre, qui n'est pas un curseur).
- Galerie de types (2026-12-05, /directions) : ambiance et ingrédients sautés (déjà tranchés plus haut). Premier assemblage refusé (« pas comme ça ») :
  accordéon Réglages / Type / Thème dans un seul panneau et aperçu au survol sur la scène. Modèle retenu = celui de Kahoot : rail d'icônes à l'extrême droite
  (Propriétés, Thèmes, Aide), un seul panneau ouvert à la fois à gauche du rail ; « Type de question » est un menu dont la grille de vignettes dessinées
  s'ouvre vers la gauche par-dessus la scène, groupée (Tester les connaissances / Recueillir des avis / Contenu) ; panneau redimensionnable par une poignée
  et fermable en entier (il reste le rail). Les aperçus sont des vignettes qui montrent déjà le rendu, pas un survol. Maquette : `design/07-assemblage-galerie.html`.
- Galerie de types, suite (2026-12-05) : maquette 07 validée (« parfait »). Peaufinage par cas de figure (`design/08-cas-de-figure.html`) :
  panneau Propriétés toujours dans le même ordre (Question : type, temps, points, lecture → réglages du type sous son nom → média → place dans le quiz),
  actions de la diapo à gauche, toujours visibles (choix de Romain 2026-12-05, « les deux ») : icônes dupliquer / supprimer sur la vignette choisie
  ou survolée + barre fixe sous la liste (↑ ↓ position, Dupliquer, Supprimer ; la suppression demande toujours dans cette barre) ; ce qui ne s'applique pas est dit en une ligne (« Sans points : question d'avis ») ; pastilles jusqu'à
  5 choix, au-delà menu à vignettes ; le panneau garde l'interface claire/sombre, le thème du quiz n'habille que la diapo ; thèmes groupés (Classiques, École,
  Fêtes, Soirée) en vignettes rendues avec la vraie police ; nouvelle fonction = un champ dans le bon bloc ou une icône dans le rail (ex. « Problèmes » avec
  son nombre), jamais un bouton de plus en haut ; panneau 280–480 px et ≤ 35 % de l'écran, par-dessus la scène sous 1100 px.
  Vignettes de thèmes : la diapo sélectionnée elle-même, rendue dans chaque thème (s'adapte au type et au contenu). Validé par Romain : groupes
  Classiques / École / Fêtes / Soirée, « Problèmes » rangé dans le rail avec son nombre.
- Historique · résultats d'une partie (2026-12-07, /directions) : ambiance et ingrédients sautés (Lexend, Papier & encre, tokens admin).
  Mise en page `design/09-historique-mise-en-page.html` : **B · Compte rendu** retenu (« mais améliorer ») — document lu de haut en bas,
  classement + titres drôles en tête, chaque question = bonne réponse + joueurs rangés Juste / Faux / Pas répondu, sommaire collé à gauche.
  Pas retenus : A (tableau questions × joueurs à déplier), C (copie corrigée de chaque joueur).
  Puis « B amélioré » (`design/10-historique-b-ameliore.html`) : les 6 ajouts gardés (barre de réussite dans le sommaire, suivre un joueur,
  grille en un coup d'œil, joueurs rangés par réponse donnée, image de la question, avis en barres + qui a voté quoi), « mais mieux organiser ».
  Rangement (`design/11-historique-b-range.html`) : **V1 · tableau des scores en tête** retenu = classement et grille fusionnés (rang, joueur,
  cases, score ; clic sur un nom = suivre, pastille « X suivi ✕ » ; clic sur une case = aller à la question), une ligne de titres drôles,
  colonne de gauche = sommaire des questions seulement. Refusé : V2 (joueurs à gauche, barre des questions collée en haut).
  Assemblage validé (`design/12-historique-assemblage.html`) : route `/admin/history/<id>` ; tableau des scores = classement (1er plus gros,
  cases aux couleurs de la grille TV + ✓ ½ ✗ lisibles sans couleur, case vide cerclée pour un avis, lien vers la question) ; titres drôles
  sur une ligne ; joueur suivi = bouton pressé (inversé), autres lignes à 40 %, pastille collée en haut « Nom ✕ », ses réponses en gras +
  anneau sur l'avatar ; sommaire 17 rem collé à gauche (texte sur 2 lignes + barre de réussite verte, pointillés pour un avis), caché sous 900 px ;
  question = kicker (n° · type · justes), titre `--step-2`, bonne réponse en vert, image 11 rem à droite, réponses regroupées par réponse donnée
  (bonne en premier sur `--success-soft`, à moitié sur `--surface`) ; avis = barres `--text-2` + qui a voté quoi ; états : squelette, erreur +
  « Réessayer », partie sans détail (classement seul + phrase).
