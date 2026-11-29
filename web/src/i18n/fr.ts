import type { Award, Fact, MyLine } from '../../../shared/protocol.ts';
import { formatSeconds } from './format.ts';

/** Every UI string lives here so the app can be translated later. */
export const t = {
  appName: 'Kahoot Local',
  notFound: { title: 'Page introuvable', body: "Cette adresse ne mène nulle part. Pour jouer, ouvre la page d'accueil.", action: "Aller à l'accueil" },
  loading: 'Chargement…',
  pages: {
    full: (page: string) => `${page} · Kahoot Local`,
    player: 'Rejoindre',
    host: 'Écran TV',
    remote: 'Télécommande',
    admin: 'Mes quiz',
    list: 'Mes quiz',
    new: 'Nouveau quiz',
    edit: 'Éditeur',
    history: 'Historique',
    games: 'Parties en cours',
    notFound: 'Page introuvable',
  },
  reconnecting: 'Connexion perdue, on se reconnecte…',
  join: {
    // read aloud instead of the emoji, which some screen readers skip
    avatarNames: {
      '🦊': 'Renard', '🐱': 'Chat', '🐸': 'Grenouille', '🐶': 'Chien', '🐼': 'Panda', '🦁': 'Lion', '🐙': 'Pieuvre', '🐵': 'Singe',
      '🐯': 'Tigre', '🐨': 'Koala', '🐷': 'Cochon', '🐮': 'Vache', '🐰': 'Lapin', '🐻': 'Ours', '🐧': 'Pingouin', '🦄': 'Licorne',
      '🐢': 'Tortue', '🦉': 'Hibou',
    } as Record<string, string>,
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
  launch: {
    title: (quiz: string) => `Lancer « ${quiz} »`,
    shuffle: 'Mélanger les questions',
    shuffleHelp: 'Un ordre différent à chaque partie.',
    anonymous: 'Anonyme',
    anonymousHelp: 'Pas de classement entre les questions : chacun voit seulement son résultat. Podium à la fin.',
    teams: 'En équipes',
    teamsHelp: 'Les équipes se forment dans la salle d’attente.',
    go: 'Lancer sur la TV',
    where: 'Où lancer la partie ?',
    onScreen: (label: string) => `Sur la TV ${label}`,
    onScreenHelp: 'La TV qui attend sur /host ; ce téléphone devient la télécommande.',
    here: 'Sur cet appareil',
    hereHelp: 'Ouvre l’écran du jeu dans un nouvel onglet ici.',
    goScreen: (label: string) => `Lancer sur la TV ${label}`,
    screenGone: 'Cette TV n’attend plus de partie. Recharge /host sur la TV puis réessaie.',
    address: 'Adresse pour les joueurs',
    addressPlaceholder: 'http://192.168.1.20:3000',
    addressHelp: 'Celle du QR code. Laisse vide pour la détection automatique ; gardée pour la prochaine fois.',
    addressInvalid: 'Elle doit commencer par http:// ou https://',
    useAddress: (a: string) => `Utiliser ${a}`,
    cancel: 'Annuler',
  },
  lobby: {
    qrAlt: 'QR code pour rejoindre la partie',
    goTo: (url: string) => `Va sur ${url} avec le code`,
    codeLabel: (code: string) => `Code de la partie : ${code.split('').join(' ')}`,
    urlUncertain: 'Adresse détectée automatiquement, peut-être fausse.',
    fixUrl: 'Corriger l’adresse',
    editUrl: 'Modifier l’adresse',
    autoUrl: 'Adresse automatique',
    urlLabel: 'Adresse du serveur pour les joueurs',
    urlHelp: 'Par exemple http://192.168.1.20:3000. Gardée sur cette TV pour les prochaines parties.',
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
    displayTitle: 'Sur mon téléphone, je veux voir :',
    preview: { question: 'Capitale de la France ?', options: ['Paris', 'Lyon', 'Nice', 'Brest'], caption: 'Aperçu de l’écran de réponse' },
    displayFull: 'La question et les réponses',
    displayFullHelp: 'Tout est écrit sur le téléphone.',
    displayShapes: 'Juste les formes ▲ ◆ ● ■',
    displayShapesHelp: 'De gros boutons de couleur ; tu lis la question et les réponses sur la TV.',
    noTeams: 'Aucune équipe pour l’instant. Crée la tienne ou attends que l’animateur en crée.',
  },
  status: {
    reading: 'Prépare-toi…',
    sent: 'Réponse envoyée',
    sentHint: 'Regarde l’écran, la correction arrive.',
    yourAnswer: 'Ta réponse :',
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
    shapesOnly: 'Juste les formes',
    showText: 'Afficher les réponses écrites',
    timeLeft: 'Temps restant',
    sliderLabel: 'Ta réponse',
    minus: (step: string) => `−\u00a0${step}`,
    plus: (step: string) => `+\u00a0${step}`,
    minusLabel: (step: string) => `Enlever ${step}`,
    plusLabel: (step: string) => `Ajouter ${step}`,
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
      ko: (answered: boolean) => (answered ? 'Raté…' : 'Trop tard'),
      neutral: () => 'Vote enregistré',
    } as Record<'ok' | 'partial' | 'ko' | 'neutral', (answered: boolean) => string>,
    answerWas: (a: string) => `C’était\u00a0: ${a}`,
    answerWasLead: 'C’était\u00a0:',
    streak: (n: number) => `${n}\u00a0d’affilée`,
    rankMove: (rank: string, delta: number) => (delta > 0 ? `${rank} ▲\u00a0${delta}` : delta < 0 ? `${rank} ▼\u00a0${-delta}` : rank),
    rankLabel: (rank: string, delta: number) => (delta > 0 ? `${rank}, ${delta} place${delta > 1 ? 's' : ''} de gagnée${delta > 1 ? 's' : ''}` : delta < 0 ? `${rank}, ${-delta} place${delta < -1 ? 's' : ''} de perdue${delta < -1 ? 's' : ''}` : rank),
  },
  standing: {
    joinAnother: 'Rejoindre une autre partie',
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
    fromPhone: 'Ou depuis ton téléphone : /admin → Jouer → « Sur la TV » ; cette TV s’appelle',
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
    listen: 'Écoutez bien…',
    playSound: 'Lancer le son',
    unmuteVideo: 'Activer le son',
    youtube: 'Vidéo YouTube',
    fullscreen: 'Plein écran (F)',
    keys: [['Espace', 'suivant'], ['P', 'pause'], ['M', 'son'], ['F', 'plein écran']] as const,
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
    awards: 'Trophées',
    restLabel: 'Suite du classement',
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
    who: 'Qui a trouvé',
    whoLabel: 'Réponse de chaque joueur',
    whoSummary: (right: number, wrong: number, waiting: number) => `${right} juste${right > 1 ? 's' : ''} · ${wrong} faux${waiting ? ` · ${waiting} réfléchi${waiting > 1 ? 'ssent' : 't'}` : ''}`,
    status: { right: 'juste', partial: 'à moitié juste', wrong: 'faux', voted: 'a voté', waiting: 'réfléchit encore' } as Record<string, string>,
    expired: 'Lien de télécommande expiré',
    expiredHint: 'Reprends la main depuis « Parties en cours » : touche « Piloter » sur la partie de la TV.',
    toGames: 'Parties en cours',
    closed: 'La partie est terminée',
    closedHint: 'Lance un autre quiz sur la TV, puis reprends la main depuis « Parties en cours ».',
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
    end: 'Terminer la partie',
    endAsk: 'Terminer pour tout le monde ?',
    endConfirm: 'Oui, terminer',
    cancel: 'Annuler',
    noPlayers: 'Attendez au moins un joueur pour lancer.',
    liveVotes: 'Réponses en direct',
    typed: 'Réponses tapées',
    noAnswerYet: 'Personne n’a encore répondu.',
    sliderLive: (correct: string, near: number, total: number) => `Bonne valeur ${correct} : ${near} sur ${total} dans la marge`,
    average: (v: string) => `Moyenne des réponses : ${v}`,
    perfectOrder: (n: number) => (n <= 1 ? `${n} ordre parfait` : `${n} ordres parfaits`),
    liveStandings: 'Classement',
    more: 'Réglages',
    mute: 'Couper le son',
    unmute: 'Remettre le son',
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
    named: (action: string, title: string) => `${action} « ${title} »`,
    importTooBig: 'Fichier trop lourd (1 Mo maximum). Les images doivent être des liens, pas incluses dans le fichier.',
    search: 'Rechercher un quiz',
    searchPlaceholder: 'Rechercher…',
    sort: 'Trier',
    sortRecent: 'Modifiés récemment',
    sortTitle: 'Titre (A → Z)',
    noMatch: (q: string) => `Aucun quiz ne contient « ${q} ».`,
    actionFailed: 'L’action n’a pas abouti. Recharge la page puis réessaie.',
  },
  live: {
    one: (quiz: string, players: string) => `Partie en cours : ${quiz} · ${players}`,
    many: (n: number) => `${n} parties en cours`,
    drive: 'Piloter depuis ce téléphone',
    choose: 'Choisir laquelle piloter',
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
    title: 'Choisir un média',
    upload: 'Envoyer un fichier',
    uploadHelp: 'Image (PNG, JPEG, GIF, WebP, 8 Mo max), vidéo (MP4, WebM) ou son (MP3, OGG, WAV, M4A), 200 Mo max.',
    url: 'Ou une adresse web (image, vidéo, son ou lien YouTube)',
    urlPlaceholder: 'https://… ou https://youtu.be/…',
    useUrl: 'Utiliser cette adresse',
    badUrl: 'Adresse invalide : elle doit commencer par http:// ou https://.',
    youtubeNote: 'Une vidéo YouTube a besoin d’internet sur la TV.',
    library: 'Fichiers déjà envoyés',
    libraryEmpty: 'Aucun fichier envoyé pour l’instant.',
    libraryError: 'Impossible de charger les fichiers.',
    pick: (kind: string) => `Choisir ce fichier (${kind})`,
    close: 'Fermer',
    tooBig: 'Fichier trop lourd (8 Mo pour une image, 200 Mo pour une vidéo ou un son).',
    badType: 'Format refusé : image PNG, JPEG, GIF ou WebP, vidéo MP4 ou WebM, son MP3, OGG, WAV ou M4A (le fichier doit vraiment en être un).',
    deleteImage: 'Supprimer le fichier',
    inUse: (titles: string[]) => `Utilisé dans ${titles.map((x) => `« ${x} »`).join(', ')} : retire-le de ces quiz pour pouvoir le supprimer.`,
    deleted: 'Fichier supprimé.',
    choose: 'Ajouter une image, une vidéo ou un son',
    change: 'Changer le média',
    remove: 'Retirer le média',
    broken: 'Média introuvable : vérifie l’adresse ou choisis-en un autre.',
    brokenFix: 'Média introuvable : clique ici pour en choisir un autre',
    kinds: { image: 'image', video: 'vidéo', audio: 'son', youtube: 'YouTube' } as Record<string, string>,
    size: 'Taille sur la TV',
    sizes: { normal: 'Normale', large: 'Grande', full: 'Plein écran' } as Record<string, string>,
    sizeHelp: { normal: 'À côté de la question.', large: 'Prend presque tout l’écran.', full: 'Derrière toute la diapo ; les textes restent lisibles sur des cartes.' } as Record<string, string>,
    start: 'Début de l’extrait (secondes)',
    startHelp: 'La TV le lance tout seul à l’affichage de la question.',
    soundCard: 'Extrait audio',
  },
  editor: {
    back: 'Mes quiz',
    quizTitle: 'Titre du quiz',
    quizTitlePlaceholder: 'Culture générale entre amis',
    theme: 'Thème',
    shuffle: 'Mélanger les questions',
    slides: 'Diapos',
    addSlide: 'Diapo',
    slideN: (n: number) => `Diapo ${n}`,
    foldSlides: 'Replier les diapos',
    unfoldSlides: 'Afficher les diapos',
    foldSettings: 'Replier les réglages',
    unfoldSettings: 'Afficher les réglages',
    preview: 'Aperçu',
    tv: 'TV',
    phone: 'Téléphone',
    playLater: 'Le quiz doit être complet et enregistré pour être joué.',
    tvHint: {
      quiz: 'Clique sur un texte pour l’écrire ; ✓ marque les bonnes réponses.',
      true_false: 'Écris l’affirmation, puis touche Vrai ou Faux pour choisir la bonne réponse.',
      poll: 'Clique sur un texte pour l’écrire ; un sondage n’a pas de bonne réponse.',
      slider: 'Écris la bonne valeur, l’unité et les bornes ; la bande verte montre la marge.',
      open: 'Écris la question et les réponses acceptées.',
      order: 'Écris les éléments dans le bon ordre : ils seront mélangés pour les joueurs.',
      content: 'Une diapo à lire entre deux questions : titre, texte ou image.',
    } as Record<string, string>,
    phoneHint: 'Ce que voient les joueurs sur leur téléphone (les réponses sont mélangées en jeu si tu l’as demandé).',
    issues: (n: number) => (n <= 1 ? `${n} problème` : `${n} problèmes`),
    issuesTitle: 'Problèmes à corriger',
    wholeQuiz: 'Quiz',
    blankSlide: 'Diapo vide : elle n’est ni enregistrée ni jouée tant que rien n’y est écrit.',
    history: 'Historique',
    undo: 'Annuler (Ctrl+Z)',
    redo: 'Rétablir (Ctrl+Maj+Z)',
    conflict: 'Ce quiz a été enregistré ailleurs (autre onglet ou autre personne) depuis que tu l’as ouvert.',
    takeTheirs: 'Charger leur version',
    keepMine: 'Garder la mienne',
    emptySlide: 'Sans titre',
    noSlides: 'Aucune diapo. Ajoute la première avec le bouton « + Diapo ».',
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
    statementPlaceholder: 'Écris une affirmation vraie ou fausse…',
    titlePlaceholder: 'Titre de la diapo',
    bodyPlaceholder: 'Texte (facultatif)',
    unitPlaceholder: 'unité',
    acceptedPlaceholder: 'Réponse',
    addImage: '+ Image, vidéo ou son',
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
    timeLimit: 'Temps pour répondre',
    timeLimitCustom: 'Temps en secondes',
    otherTime: 'Autre',
    seconds: (n: number) => `${n} s`,
    readTime: 'Lecture avant les réponses',
    readTimeHelp: 'La question s’affiche seule avant les réponses.',
    points: 'Points',
    pointsOptions: { 0: 'Aucun', 1: 'Normaux', 2: 'Doubles' },
    shuffleAnswers: 'Mélanger les réponses',
    allowMultiple: 'Plusieurs votes par joueur',
    image: 'Média',
    duplicate: 'Dupliquer la diapo',
    moveSlide: 'Déplacer la diapo',
    slideUp: '↑ Monter',
    slideDown: '↓ Descendre',
    titleCount: (n: number, max: number) => `${n} / ${max}`,
    delete: 'Supprimer la diapo',
    deleteAsk: 'Supprimer cette diapo ?',
    cancel: 'Annuler',
    status: {
      idle: '',
      pending: 'Modifications en attente…',
      saving: 'Enregistrement…',
      saved: 'Enregistré',
      invalid: 'Brouillon gardé dans ce navigateur : corrige les problèmes pour l’enregistrer.',
      error: 'L’enregistrement a échoué.',
      offline: 'Serveur injoignable : modifications gardées dans ce navigateur.',
      conflict: 'Non enregistré : version plus récente ailleurs.',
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

/** The player's own line on their result screen, comparing them with the room. */
export function myLine(line: MyLine, seed = 0): string {
  const pick = (options: string[]): string => options[seed % options.length]!;
  switch (line.kind) {
    case 'fastest':
      return pick([`Le plus rapide du salon${NB}!`, `Personne n’a dégainé plus vite${NB}!`]);
    case 'beat':
      return line.seconds === 0
        ? pick([`Devant ${line.name}, d’un cheveu.`, `${line.name} arrive juste derrière toi. Photo-finish.`])
        : `Plus rapide que ${line.name}, de ${line.seconds}${NB}seconde${line.seconds > 1 ? 's' : ''}.`;
    case 'alone':
      return pick([`Toi seul as trouvé. Respect.`, `Seul à avoir trouvé${NB}: le salon s’incline.`]);
    case 'everyone':
      return pick([`Tout le monde a trouvé, facile celle-là.`, `Sans faute pour tout le salon.`]);
    case 'crowd': {
      const share = line.wrong / line.others;
      const [who, verb] =
        share >= 0.75 ? ['presque tout le salon', 's’est trompé'] : share >= 0.5 ? ['la moitié du salon', 's’est trompée'] : line.wrong > 1 ? [`${line.wrong}${NB}autres`, 'se sont trompés'] : ['un autre', 's’est trompé'];
      return pick([`Rassure-toi, ${who} ${verb} aussi.`, `Pas de panique${NB}: ${who} ${verb} aussi.`]);
    }
    case 'onlyMe':
      return pick([`Seul contre tous sur ce coup-là.`, `Tout le monde a trouvé… sauf toi.`]);
    case 'nobody':
      return pick([`Personne n’a trouvé, tu es en bonne compagnie.`, `Le salon entier s’est planté avec toi.`]);
    case 'late':
      return pick([`Le chrono n’attend personne.`, `Trop lent, la prochaine sera la bonne.`]);
  }
}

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
