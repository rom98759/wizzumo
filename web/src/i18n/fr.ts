import type { Award, Fact } from '../../../shared/protocol.ts';
import { formatSeconds } from './format.ts';

/** Every UI string lives here so the app can be translated later. */
export const t = {
  appName: 'Kahoot Local',
  notFound: { title: 'Page introuvable', body: "Cette adresse ne mène nulle part. Pour jouer, ouvre la page d'accueil.", action: "Aller à l'accueil" },
  loading: 'Chargement…',
  reconnecting: 'Connexion perdue, on se reconnecte…',
  join: {
    title: 'Rejoindre la partie',
    code: 'Code de la partie',
    codeHelp: 'Les 6 chiffres affichés sur la TV',
    name: 'Ton pseudo',
    nameHelp: '20 caractères maximum',
    avatar: 'Ton avatar',
    submit: 'Rejoindre',
    errors: {
      codeFormat: 'Le code fait 6 chiffres.',
      unknownCode: 'Aucune partie avec ce code. Vérifie l’écran.',
      rate: 'Trop d’essais. Attends une minute avant de réessayer.',
      nameEmpty: 'Choisis un pseudo.',
      nameLong: '20 caractères maximum.',
      started: 'La partie a déjà commencé. Attends la suivante !',
      full: 'La partie est complète.',
      timeout: 'Le serveur ne répond pas. Vérifie ta connexion et réessaie.',
      generic: 'Impossible de rejoindre pour le moment. Réessaie.',
    },
  },
  lobby: {
    qrAlt: 'QR code pour rejoindre la partie',
    goTo: (url: string) => `Va sur ${url} avec le code`,
    codeLabel: (code: string) => `Code de la partie : ${code.split('').join(' ')}`,
    urlUncertain: 'Adresse détectée automatiquement, peut-être fausse.',
    fixUrl: 'Corriger l’adresse',
    urlLabel: 'Adresse du serveur pour les joueurs',
    urlHelp: 'Par exemple http://192.168.1.20:3000',
    urlInvalid: 'Adresse invalide : elle doit commencer par http:// ou https://',
    saveUrl: 'Enregistrer',
    empty: 'En attente des joueurs… Scanne le QR code ou tape le code sur ton téléphone.',
    playersLabel: 'Joueurs connectés',
    kickAsk: (name: string) => `Exclure ${name} ?`,
    kick: 'Exclure',
    cancel: 'Annuler',
    shuffle: 'Mélanger les questions',
    leaderboard: 'Classement après chaque question',
    teamsMode: 'Jouer en équipes',
    solo: 'Jouer en solo',
    inGame: 'Tu es dans la partie !',
    watchScreen: 'Regarde la TV : la partie commence bientôt.',
    players: (n: number) => (n <= 1 ? `${n} joueur` : `${n} joueurs`),
    teams: 'Choisis ton équipe',
    myTeam: 'Ton équipe',
    join: 'Rejoindre',
    joined: 'Dans cette équipe',
    members: (n: number) => (n <= 1 ? `${n} membre` : `${n} membres`),
    newTeam: 'Créer mon équipe',
    newTeamName: 'Nom de l’équipe',
    create: 'Créer',
    teamErrors: { name: 'Donne un nom à ton équipe.', limit: 'Il y a déjà trop d’équipes.', phase: 'La partie a commencé.', generic: 'Impossible pour le moment.' },
    compactPref: 'Formes seules sur mon téléphone',
    compactHelp: 'Plus gros boutons, la question se lit sur la TV.',
    noTeams: 'Aucune équipe pour l’instant. Crée la tienne ou attends que l’animateur en crée.',
  },
  status: {
    reading: 'Prépare-toi…',
    sent: 'Réponse envoyée',
    sentHint: 'Regarde l’écran, la correction arrive.',
    paused: 'Pause',
    pausedHint: 'L’animateur a mis la partie en pause.',
    content: 'Regarde l’écran',
    closed: {
      hostLeft: { title: 'La partie est terminée', body: 'L’animateur a fermé la partie.' },
      kicked: { title: 'Tu as été retiré de la partie', body: 'L’animateur t’a retiré. Tu peux rejoindre une autre partie.' },
      expired: { title: 'La partie a expiré', body: 'Elle est restée trop longtemps sans activité.' },
    },
    again: 'Rejoindre une partie',
  },
  answer: {
    validate: 'Valider',
    validateMany: (n: number) => (n === 0 ? 'Choisis au moins une réponse' : n === 1 ? 'Valider 1 réponse' : `Valider ${n} réponses`),
    validateOrder: 'Valider cet ordre',
    shapesOnly: 'Formes seules',
    showText: 'Afficher le texte',
    timeLeft: 'Temps restant',
    sliderLabel: 'Ta réponse',
    openLabel: 'Ta réponse',
    openHelp: (n: number) => `${n} caractères maximum`,
    orderLabel: 'Classe les éléments',
    up: (item: string) => `Monter « ${item} »`,
    down: (item: string) => `Descendre « ${item} »`,
    sentIn: (s: string) => `Envoyée en ${s}`,
    errors: {
      phase: 'Trop tard, le temps est écoulé !',
      stale: 'Trop tard, on est passé à la suite.',
      shape: 'Réponse invalide. Réessaie.',
      timeout: 'Le serveur ne répond pas. Réessaie.',
      generic: 'Réponse non envoyée. Réessaie.',
    },
  },
  result: {
    title: {
      ok: () => 'Bien vu\u00a0!',
      partial: () => 'Pas loin\u00a0!',
      ko: (answered: boolean) => (answered ? 'Raté' : 'Trop tard'),
      neutral: () => 'Vote enregistré',
    } as Record<'ok' | 'partial' | 'ko' | 'neutral', (answered: boolean) => string>,
    answerWas: (a: string) => `C’était\u00a0: ${a}`,
    streak: (n: number) => `Série de ${n}`,
  },
  standing: {
    rank: (r: string) => `Tu es ${r}`,
    climbed: (n: number) => `▲ ${n} place${n > 1 ? 's' : ''} gagnée${n > 1 ? 's' : ''}`,
    dropped: (n: number) => `▼ ${n} place${n > 1 ? 's' : ''} perdue${n > 1 ? 's' : ''}`,
    team: (name: string, rank: string, pts: string) => `Ton équipe ${name} : ${rank}, ${pts} pts`,
    top: 'Classement',
    podiumWin: (r: string) => `Bravo, tu finis ${r}\u00a0!`,
    podiumEnd: (r: string) => `Partie terminée : tu finis ${r}`,
    myAwards: 'Tes trophées',
  },
  login: {
    title: 'Accès animateur',
    body: 'Cette instance est protégée. Entre le mot de passe défini par ADMIN_PASSWORD.',
    password: 'Mot de passe',
    submit: 'Se connecter',
    wrong: 'Mot de passe incorrect.',
    rate: 'Trop d’essais, attends une minute.',
    network: 'Serveur injoignable. Vérifie qu’il tourne puis réessaie.',
  },
  picker: {
    title: 'Choisis un quiz',
    count: (n: number) => (n <= 1 ? `${n} question` : `${n} questions`),
    start: 'Lancer ce quiz',
    empty: 'Aucun quiz pour l’instant. Crée-en un dans l’éditeur (page /admin).',
    error: 'Impossible de charger les quiz.',
    retry: 'Réessayer',
    offline: 'Serveur injoignable. Vérifie qu’il tourne puis réessaie.',
    lost: 'La partie précédente n’existe plus (serveur redémarré ou partie expirée). Choisis un quiz.',
    authLost: 'Ta session animateur a expiré. Recharge la page pour te reconnecter.',
    createFailed: 'Impossible de créer la partie. Réessaie.',
  },
  teams: {
    title: 'Équipes',
    add: 'Ajouter une équipe',
    shuffle: 'Répartir au hasard',
    remove: (name: string) => `Supprimer l’équipe ${name}`,
    empty: 'Aucune équipe : les joueurs peuvent créer la leur, sinon deux équipes seront créées au lancement.',
    noMembers: 'Personne pour l’instant',
  },
  host: {
    closed: 'Cette partie est fermée',
    newGame: 'Nouvelle partie',
    next: {
      lobby: 'Lancer la partie',
      reading: 'Passer',
      answering: 'Voir la correction',
      reveal: 'Suite',
      leaderboard: 'Question suivante',
      content: 'Suite',
    },
  },
  tv: {
    answered: (n: number, total: number) => `${n} / ${total} ont répondu`,
    getReady: 'Préparez-vous…',
    typeHint: {
      slider: 'Choisissez une valeur sur votre téléphone',
      open: 'Tapez votre réponse sur votre téléphone',
      order: 'Remettez dans l’ordre sur votre téléphone',
    },
    answerWas: (a: string) => `La réponse : ${a}`,
    noAnswers: 'Aucune réponse cette fois.',
    perfect: (n: number) => (n === 0 ? 'Personne n’a trouvé l’ordre exact.' : n === 1 ? '1 personne a trouvé l’ordre exact.' : `${n} personnes ont trouvé l’ordre exact.`),
    left: (n: number) => (n === 1 ? 'Encore 1 question' : `Encore ${n} questions`),
    lastDone: 'C’était la dernière question',
    others: (n: number, teams: boolean) => (teams ? `+ ${n} autre${n > 1 ? 's' : ''} équipe${n > 1 ? 's' : ''}` : `+ ${n} autre${n > 1 ? 's' : ''} joueur${n > 1 ? 's' : ''}`),
    deltaLabel: (d: number) => (d > 0 ? `gagne ${d} place${d > 1 ? 's' : ''}` : d < 0 ? `perd ${-d} place${d < -1 ? 's' : ''}` : 'même place'),
    podium: 'Podium',
    standings: 'Classement',
    votes: (n: number) => (n <= 1 ? `${n} vote` : `${n} votes`),
    rightAnswer: 'Bonne réponse',
    pausedHint: 'Appuyez sur P pour reprendre.',
    pause: 'Pause',
    resume: 'Reprendre',
    end: 'Terminer la partie',
    mute: 'Couper le son',
    unmute: 'Remettre le son',
  },
  remote: {
    title: 'Télécommande',
    expired: 'Lien de télécommande expiré',
    expiredHint: 'Rescannez le QR code « Télécommande » affiché sur la TV.',
    closed: 'La partie est terminée',
    closedHint: 'Vous pouvez fermer cette page.',
    phase: {
      lobby: 'Salle d’attente',
      reading: 'Lecture de la question',
      answering: 'Réponses en cours',
      reveal: 'Correction',
      leaderboard: 'Classement',
      content: 'Diapositive',
      podium: 'Podium',
    standings: 'Classement',
    votes: (n: number) => (n <= 1 ? `${n} vote` : `${n} votes`),
    rightAnswer: 'Bonne réponse',
    },
    players: (n: number) => (n <= 1 ? `${n} joueur` : `${n} joueurs`),
    current: 'À l’écran',
    nextUp: 'Ensuite',
    noNext: 'C’est la dernière.',
    soundOn: 'Son activé',
    soundOff: 'Son coupé',
    end: 'Terminer la partie',
    endAsk: 'Terminer pour tout le monde ?',
    endConfirm: 'Oui, terminer',
    cancel: 'Annuler',
    noPlayers: 'Attendez au moins un joueur pour lancer.',
  },
  mode: { toLight: 'Passer en mode clair', toDark: 'Passer en mode sombre' },
  themes: { neutre: 'Neutre', plateau: 'Plateau télé', kermesse: 'Kermesse', copie: 'Copie corrigée', stickers: 'Stickers' },
  admin: {
    questionN: (n: number) => `Question ${n}`,
    titleLabel: 'Titre',
    copySuffix: '(copie)',
    brand: 'Kahoot Local',
    navLabel: 'Administration',
    navQuizzes: 'Mes quiz',
    navHistory: 'Historique',
    navGames: 'Parties en cours',
    toHost: 'Animer une partie',
    quizzesTitle: 'Mes quiz',
    newQuiz: 'Nouveau quiz',
    import: 'Importer un fichier',
    empty: 'Aucun quiz pour l’instant. Crée le premier avec « Nouveau quiz », ou importe un fichier JSON exporté d’une autre installation.',
    play: 'Jouer',
    edit: 'Modifier',
    duplicate: 'Dupliquer',
    export: 'Exporter',
    delete: 'Supprimer',
    deleteAsk: (title: string) => `Supprimer « ${title} » ?`,
    imported: (title: string) => `Quiz importé : « ${title} ».`,
    duplicated: (title: string) => `Copie créée : « ${title} ».`,
    importNotJson: (name: string) => `« ${name} » n’est pas un fichier JSON lisible.`,
    importFailed: (name: string) => `« ${name} » n’a pas été importé :`,
    networkError: 'Serveur injoignable. Vérifie qu’il tourne puis réessaie.',
    actionFailed: 'L’action n’a pas abouti. Recharge la page puis réessaie.',
  },
  games: {
    title: 'Parties en cours',
    help: 'Ouvre cette page sur ton téléphone puis touche « Piloter » : il devient la télécommande de la TV (suivant, pause, son, classement).',
    empty: 'Aucune partie en cours. Lance un quiz sur la TV avec « Animer une partie », puis reviens ici.',
    error: 'Impossible de charger les parties en cours.',
    refresh: 'Actualiser',
    drive: 'Piloter',
    code: (code: string) => `Salle ${code.slice(0, 3)} ${code.slice(3)}`,
    players: (n: number) => (n <= 1 ? `${n} joueur` : `${n} joueurs`),
    phase: { lobby: 'Salle d’attente', podium: 'Podium', other: 'En jeu' } as Record<string, string>,
  },
  history: {
    title: 'Historique des parties',
    empty: 'Aucune partie terminée pour l’instant. Les 100 dernières parties jouées jusqu’au podium apparaissent ici.',
    error: 'Impossible de charger l’historique.',
    when: 'Date',
    quiz: 'Quiz',
    mode: 'Mode',
    players: 'Joueurs',
    winner: 'Gagnant',
    score: 'Points',
    solo: 'Solo',
    teams: 'Équipes',
  },
  media: {
    title: 'Choisir une image',
    upload: 'Envoyer une image',
    uploadHelp: 'PNG, JPEG, GIF ou WebP, 8 Mo maximum.',
    url: 'Ou une adresse web',
    urlPlaceholder: 'https://…',
    useUrl: 'Utiliser cette adresse',
    badUrl: 'Adresse invalide : elle doit commencer par http:// ou https://.',
    library: 'Images déjà envoyées',
    libraryEmpty: 'Aucune image envoyée pour l’instant.',
    libraryError: 'Impossible de charger les images.',
    pick: 'Choisir cette image',
    close: 'Fermer',
    tooBig: 'Image trop lourde (8 Mo maximum).',
    badType: 'Format refusé : PNG, JPEG, GIF ou WebP uniquement.',
    choose: 'Choisir une image',
    change: 'Changer d’image',
    remove: 'Retirer l’image',
    broken: 'Image introuvable : vérifie l’adresse ou choisis-en une autre.',
  },
  editor: {
    back: 'Mes quiz',
    quizTitle: 'Titre du quiz',
    quizTitlePlaceholder: 'Culture générale entre amis',
    theme: 'Thème',
    shuffle: 'Mélanger les questions',
    slides: 'Questions',
    add: 'Ajouter',
    addLabel: 'Ajouter une question',
    issues: (n: number) => (n <= 1 ? `${n} problème` : `${n} problèmes`),
    emptySlide: 'Sans titre',
    noSlides: 'Aucune question. Ajoute la première avec le bouton « Ajouter ».',
    loadFailed: 'Ce quiz est introuvable ou illisible.',
    types: {
      quiz: 'Quiz',
      true_false: 'Vrai ou faux',
      poll: 'Sondage',
      slider: 'Curseur',
      open: 'Réponse libre',
      order: 'Remettre dans l’ordre',
      content: 'Diapo',
    },
    typeHelp: {
      quiz: '2 à 6 réponses ; coche toutes les bonnes.',
      true_false: 'Une affirmation, les joueurs disent vrai ou faux.',
      poll: 'Pas de bonne réponse, pas de points : on compte les votes.',
      slider: 'Les joueurs visent une valeur ; la marge donne des points aux plus proches.',
      open: 'Les joueurs tapent leur réponse ; majuscules et accents sont ignorés.',
      order: 'Écris les éléments dans le bon ordre : ils seront mélangés pour les joueurs.',
      content: 'Une diapo à lire, sans réponse : titre, texte ou image.',
    },
    question: 'Question',
    questionPlaceholder: 'Écris ta question…',
    statement: 'Affirmation',
    options: 'Réponses',
    option: (n: number) => `Réponse ${n}`,
    correct: 'Bonne réponse',
    addOption: 'Ajouter une réponse',
    remove: 'Retirer',
    trueFalseAnswer: 'La bonne réponse est',
    min: 'Minimum',
    max: 'Maximum',
    step: 'Pas',
    target: 'Bonne valeur',
    margin: 'Marge acceptée',
    marginHelp: 'Écart toléré autour de la bonne valeur.',
    unit: 'Unité',
    unitHelp: 'Facultatif : « km », « € », « ans »…',
    accepted: 'Réponses acceptées',
    acceptedOne: (n: number) => `Réponse acceptée ${n}`,
    addAccepted: 'Ajouter une variante',
    items: 'Éléments, dans le bon ordre',
    item: (n: number) => `Élément ${n}`,
    addItem: 'Ajouter un élément',
    moveUp: 'Monter',
    moveDown: 'Descendre',
    slideTitle: 'Titre',
    body: 'Texte',
    settings: 'Réglages',
    type: 'Type',
    timeLimit: 'Temps pour répondre (s)',
    readTime: 'Temps de lecture (s)',
    readTimeHelp: 'La question s’affiche seule avant les réponses.',
    points: 'Points',
    pointsOptions: { 0: 'Aucun', 1: 'Normaux', 2: 'Doubles' },
    shuffleAnswers: 'Mélanger les réponses',
    allowMultiple: 'Plusieurs votes par joueur',
    image: 'Image',
    duplicate: 'Dupliquer la question',
    delete: 'Supprimer la question',
    deleteAsk: 'Supprimer cette question ?',
    cancel: 'Annuler',
    status: {
      idle: '',
      pending: 'Modifications en attente…',
      saving: 'Enregistrement…',
      saved: 'Enregistré',
      invalid: 'Brouillon gardé dans ce navigateur : corrige les problèmes pour l’enregistrer.',
      error: 'L’enregistrement a échoué.',
      offline: 'Serveur injoignable : modifications gardées dans ce navigateur.',
    },
    retry: 'Réessayer',
    restoreAsk: (when: string) => `Un brouillon non enregistré du ${when} existe pour ce quiz.`,
    restore: 'Reprendre le brouillon',
    discard: 'Ignorer',
  },
  progress: (i: number, n: number) => `Question ${i} / ${n}`,
  pts: (p: string) => `${p} pts`,
} as const;

/** A funny line split around its keyword, which the screens show in the accent colour. */
export type Line = { before: string; highlight: string; after: string };

type Name = (id: string) => string;

const L = (before: string, highlight: string, after: string): Line => ({ before, highlight, after });
const NB = '\u00a0'; // French puts a non-breaking space before ? ! :

/** Several wordings per situation; `seed` (the question number) picks one so lines vary over a game. */
export function factLine(fact: Fact, name: Name, seed = 0): Line {
  const pick = (options: Line[]): Line => options[seed % options.length]!;
  switch (fact.kind) {
    case 'overtake': {
      const a = name(fact.playerId);
      const b = name(fact.overtakenId);
      return pick([
        L(`${a} double `, b, '. Sans clignotant.'),
        L(`${a} passe devant `, b, '. Rien de personnel.'),
        L('', b, ` vient de se faire doubler par ${a}.`),
      ]);
    }
    case 'streak': {
      const a = name(fact.playerId);
      return pick([
        L(`${a} enchaîne `, `${fact.count} bonnes réponses`, `. Quelqu’un pour l’arrêter${NB}?`),
        L('', `${fact.count} d’affilée`, ` pour ${a}. Ça devient suspect.`),
        L(`${a} est en feu${NB}: `, `${fact.count} sans faute`, '.'),
      ]);
    }
    case 'coldStreak': {
      const a = name(fact.playerId);
      return pick([
        L(`${a}${NB}: `, `${fact.count} ratés`, ' de suite. La prochaine sera la bonne.'),
        L('', `${fact.count} questions`, ` sans trouver pour ${a}. On y croit encore.`),
      ]);
    }
    case 'fastest': {
      const a = name(fact.playerId);
      const t = formatSeconds(fact.ms);
      return pick([
        L(`${a} a trouvé en `, t, `. Lecture en diagonale${NB}?`),
        L('', t, `${NB}: c’est tout ce qu’il a fallu à ${a}.`),
        L('Réponse juste en ', t, ` pour ${a}. Les doigts avant le cerveau.`),
      ]);
    }
    case 'lonely': {
      const a = name(fact.playerId);
      return pick([
        L('Une seule bonne réponse, signée ', a, '.'),
        L('', a, ' a trouvé. Et personne d’autre.'),
        L(`Contre tout le monde, et pourtant juste${NB}: `, a, '.'),
      ]);
    }
    case 'nobody':
      return pick([
        L('', 'Personne', ' n’a trouvé. Question trop dure, évidemment.'),
        L('', 'Zéro', ' bonne réponse. On passe vite à la suite.'),
      ]);
  }
}

export function awardLine(award: Award, name: Name, teamName: Name): { title: string; detail: string } {
  const who = name(award.playerId);
  switch (award.kind) {
    case 'fastest':
      return { title: `Main la plus rapide · ${who}`, detail: 'Les doigts plus vite que le cerveau.' };
    case 'lanterneRouge':
      return { title: `Lanterne rouge · ${who}`, detail: 'Revanche à la prochaine partie. Peut-être.' };
    case 'pollKing':
      return { title: `Roi du sondage · ${who}`, detail: 'Toujours d’accord avec la majorité.' };
    case 'bestStreak':
      return { title: `Meilleure série · ${who}`, detail: 'Aucune faute pendant un bon moment.' };
    case 'mvp':
      return { title: `MVP · ${who}`, detail: award.teamId ? `Le pilier de ${teamName(award.teamId)}.` : 'Le pilier de son équipe.' };
  }
}
