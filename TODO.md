# Pistes d'amélioration

Liste unique fusionnée des idées notées dans le README (certaines étaient marquées comme faites à tort, donc tout est regroupé ici sans distinction de statut).

## Types de questions & contenu

- Nouveaux types de questions : curseur, échelle (min-max), question ouverte, puzzle, classement reponses
- Vidéo intégrée + bibliothèque de médias en direct (GIF, images libres de droit)
- Support audio dans les questions (le champ media gère déjà l'image)

## Personnalisation

- Appliquer réellement le thème choisi dans l'admin à l'écran hôte/joueur (fond, couleurs), pas juste le stocker
- Musique d'ambiance
- Avatar personnalisable (personnage + tenue, pas juste un emoji tête)

## Écran hôte / joueur

- Réécriture complète de l'écran hôte et de l'écran joueur en React
- Refonte complète de l'host
- Interface façon Kahoot : question + réponses centrées, contour visuel autour de la question/des réponses, bouton "suivant" en haut à droite
- Avant de lancer une partie configurer si on veut melanger les questions
- Afficher le thème sur l'host
- Afficher le nombre de joueurs qui ont fini de répondre
- Indication de réussite/échec juste après avoir répondu + point (côté joueur)
- Optimiser le temps de réponse entre joueur et serveur
- Garder la même page/le même endroit en cas de déconnexion (reprendre en jeu là où on était)
- Déconnexion des joueurs si l'hôte coupe la partie
- Page host, Derouler question : Afficher la question x temps, afficher question + propositions, afficher la reponse bonne et nombre de reponse par question petit graphe + bonne reponse. Passer au classement intermediaire avec animation montee/descente + petit message streak.

## Interface admin

- Preview des slides dans l'admin (+ preview du thème)
- Garder la même slide ouverte en cas de retour dans l'éditeur
- Alerte visuelle (vignette rouge) quand il manque une bonne réponse en édition
- Auto-save en édition avec toast discret de confirmation
- Fix : sauvegarder ne doit pas sortir du mode édition
- Fix : image doit etre en dessous du texte
- Fix : si image dans la question les butons sont decaler vers le bas.
- Deplacer le mode melanger les questions vers interface host
- Dans interface slide avoir directement button pour ajouter une image qui ouvre overlay avec soit url, soit upload image, soit choisir dans la bibliotheque de media, soit choisir dans les images libres de droit. (voir si on peut faire un overlay avec react)
- mode edit : afficher preview overlay live slide pour laquelle j'edite
- fix: preview live n'est pas centre et n'est pas sur la totalité de l'ecran (il est en haut a gauche et zoom)
- fix : si url image n'existe paa affiche quand meme vide
- Texte avec saut de ligne a l'infini casse tout visuellement, il faut limiter le nombre de saut de ligne a 2 ou 3 max tout comme taille max de texte pour que ca reste joli et lisible. (voir si on peut faire un overlay avec react)

## Technique / infra

- Base de données (SQLite) au lieu de fichiers JSON, pour un historique plus riche

## Modes de jeu additionnels

- Team Battle / Rapid Fire / Mystery Mode
