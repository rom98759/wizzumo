import type { Award, Fact, MyLine } from '../../../shared/protocol.ts';
import { formatSeconds } from './format.ts';

/** Every UI string lives here so the app can be translated later. */
export const t = {
  appName: 'Wizzumo',
  notFound: { title: 'Page introuvable', body: "Cette adresse ne mène nulle part. Pour jouer, ouvre la page d'accueil.", action: "Aller à l'accueil" },
  loading: 'Chargement…',
  pages: {
    full: (page: string) => `${page} · Wizzumo`,
    player: 'Rejoindre',
    host: 'Écran TV',
    remote: 'Télécommande',
    admin: 'Mes quiz',
    list: 'Mes quiz',
    new: 'Nouveau quiz',
    edit: 'Éditeur',
    history: 'Historique',
    played: 'Partie jouée',
    games: 'Parties en cours',
    notFound: 'Page introuvable',
  },
  reconnecting: 'Connexion perdue, on se reconnecte…',
  leave: { button: 'Quitter', ask: 'Quitter la partie ?', stay: 'Rester', confirm: 'Quitter' },
  profile: {
    title: 'Ton personnage',
    open: 'Personnaliser mon personnage',
    close: 'Fermer',
    avatar: 'Avatar',
    color: 'Couleur',
    draw: 'Dessiner',
    redraw: 'Mon dessin',
    drawOver: 'Dessiner sur mon personnage',
    redrawOver: 'Modifier mon dessin',
    locked: 'L’animateur a choisi ton avatar. Tu peux encore changer de couleur.',
    colorNames: { '#d9472b': 'Rouge', '#0f7a80': 'Turquoise', '#d99a1f': 'Ocre', '#8a3a6e': 'Prune', '#3f6fb5': 'Bleu', '#4f8a3c': 'Vert', '#b8562f': 'Rouille', '#6b5fa8': 'Violet' } as Record<string, string>,
    errors: { locked: 'L’animateur a choisi ton avatar.', generic: 'Impossible de changer pour le moment.' },
  },
  doodle: {
    title: 'Dessine ton avatar',
    hint: 'Au doigt : tout ce qui est dans le cercle sera vu.',
    padLabel: 'Zone de dessin',
    colors: ['Noir', 'Rouge', 'Jaune', 'Vert', 'Bleu', 'Violet'],
    ink: 'Encre restante',
    undo: 'Annuler le dernier trait',
    clear: 'Tout effacer',
    keep: 'Garder ce dessin',
    keepNone: 'Garder sans dessin',
    size: 'Taille du trait',
    sizes: ['Fin', 'Moyen', 'Épais'],
    overHint: 'Au doigt : dessine par-dessus ton personnage (lunettes, cicatrice, tatouage…).',
    back: 'Retour',
    full: 'Il n’y a plus de place : annule un trait pour continuer.',
    empty: 'Dessine quelque chose d’abord.',
  },
  join: {
    resumeFailed: 'Ta place n’a pas pu être reprise toute seule. Rejoins avec le code et le même pseudo pour la retrouver.',
    title: 'Rejoindre la partie',
    code: 'Code de la partie',
    codeHelp: 'Les 6 chiffres affichés sur la TV',
    name: 'Ton pseudo',
    nameHelp: '20 caractères maximum',
    avatar: 'Ton avatar',
    submit: 'Rejoindre',
    pendingTitle: 'Demande envoyée',
    pendingHint: 'La partie a déjà commencé : l’animateur doit te faire entrer. Tu arrives à la question suivante.',
    pendingCancel: 'Annuler',
    errors: {
      codeFormat: 'Le code fait 6 chiffres.',
      unknownCode: 'Aucune partie avec ce code. Vérifie l’écran.',
      rate: 'Trop d’essais. Attends une minute avant de réessayer.',
      nameEmpty: 'Choisis un pseudo.',
      nameLong: '20 caractères maximum.',
      started: 'Cette partie est finie. Attends la suivante !',
      full: 'La partie est complète.',
      refused: 'L’animateur a déjà refusé ta demande pour cette partie.',
      timeout: 'Le serveur ne répond pas. Vérifie ta connexion et réessaie.',
      generic: 'Impossible de rejoindre pour le moment. Réessaie.',
    },
  },
  launch: {
    title: (quiz: string) => `Lancer « ${quiz} »`,
    shuffle: 'Questions dans le désordre',
    shuffleHelp: 'Un ordre différent à chaque partie. Les diapos « Ne jamais déplacer » restent à leur numéro.',
    anonymous: 'Anonyme',
    anonymousHelp: 'Pas de classement entre les questions : chacun voit seulement son résultat. Podium à la fin.',
    teams: 'En équipes',
    teamsHelp: 'Les équipes se forment dans la salle d’attente.',
    auto: 'Défilement automatique',
    autoHelp: 'La correction et le classement s’enchaînent seuls, sans appuyer sur Espace ; une diapo reste deux fois plus longtemps. Tu peux l’arrêter depuis la télécommande.',
    autoChoices: { 0: 'Non', 5: 'Rapide · 5 s', 10: 'Normal · 10 s', 20: 'Lent · 20 s' } as Record<number, string>,
    go: 'Lancer la partie',
    otherTv: 'Ou sur une autre TV qui attend sur /host (cet appareil devient alors la télécommande) :',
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
    teamsOn: 'En équipes',
    teamsHelp: 'Passer la partie en équipes (ou revenir en solo) avant de la lancer',
    qrAlt: 'QR code pour rejoindre la partie',
    qrShape: 'Forme du QR code',
    qrShapes: { square: 'Carrés', rounded: 'Arrondis', dots: 'Points' } as Record<string, string>,
    goTo: (url: string) => `Va sur ${url} avec le code`,
    codeLabel: (code: string) => `Code de la partie : ${code.split('').join(' ')}`,
    urlUncertain: 'Adresse détectée automatiquement, peut-être fausse.',
    autoUrl: 'Adresse automatique',
    urlLabel: 'Adresse du serveur pour les joueurs',
    urlHelp: 'Par exemple http://192.168.1.20:3000. Gardée sur cette TV pour les prochaines parties.',
    urlInvalid: 'Adresse invalide : elle doit commencer par http:// ou https://',
    saveUrl: 'Enregistrer',
    empty: 'En attente des joueurs… Scanne le QR code ou tape le code sur ton téléphone.',
    playersLabel: 'Joueurs connectés',
    kickNow: (name: string) => `Exclure ${name}`,
    resetAvatar: (name: string) => `Remplacer le dessin de ${name} par un animal au hasard`,
    settings: 'Adresse des joueurs',
    settingsCheck: 'Adresse des joueurs : à vérifier',
    needPlayers: 'Il faut au moins un joueur pour lancer.',
    kick: 'Exclure',
    cancel: 'Annuler',
    leaderboard: 'Classement après chaque question',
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
      refused: { title: 'Demande refusée', body: 'L’animateur ne t’a pas fait entrer dans cette partie.' },
      late: { title: 'La partie est finie', body: 'Elle s’est terminée avant que l’animateur te fasse entrer. Attends la suivante !' },
    },
    again: 'Rejoindre une partie',
  },
  answer: {
    pinPlaced: 'Épingle posée',
    pinPad: 'Carte : fais-la glisser pour mettre l’endroit sous la croix',
    pinHint: 'Fais glisser la carte sous la croix, zoome avec deux doigts ou + / −.',
    pinSend: 'Ici !',
    zoomIn: 'Zoomer',
    zoomOut: 'Dézoomer',
    scaleLabel: (min: number, max: number) => `Ta note, de ${min} à ${max}`,
    scaleEnd: (v: number, word: string) => `${v} : ${word}`,
    wordLabel: 'Ton mot',
    wordsLabel: (max: number) => `Tes mots (jusqu’à ${max})`,
    addWord: 'Ajouter',
    removeWord: (w: string) => `Retirer « ${w} »`,
    sendWords: (n: number, max: number) => `Envoyer (${n} / ${max})`,
    ideaLabel: 'Ton idée',
    ideasLabel: (max: number) => `Tes idées (jusqu’à ${max})`,
    addIdea: 'Ajouter une idée',
    removeIdea: (w: string) => `Retirer « ${w} »`,
    sendIdeas: (n: number, max: number) => (max > 1 ? `Envoyer (${n} / ${max})` : 'Envoyer'),
    ideaHelp: 'Une idée courte, comme sur un post-it.',
    answerLabel: 'Ta réponse',
    answerHelp: 'Quelques mots.',
    votesLeft: (left: number, total: number) => (left === 0 ? `Tu as collé tes ${total} pastilles` : `${left} pastille${left > 1 ? 's' : ''} à coller sur ${total}`),
    sendVotes: (n: number) => (n > 1 ? `Valider mes ${n} votes` : 'Valider mon vote'),
    voteLead: 'Touche les idées que tu préfères',
    nothingToVote: 'Il n’y a rien à voter pour toi : les idées sont toutes de toi.',
    ideasSent: (n: number) => (n > 1 ? `${n} idées envoyées` : 'Idée envoyée'),
    votesSent: (n: number) => (n > 1 ? `${n} votes envoyés` : 'Vote envoyé'),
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
    joinRequests: 'Demandes pour rejoindre la partie',
    wantsIn: (name: string) => `${name} veut jouer`,
    moreRequests: (n: number) => `+ ${n} autre${n > 1 ? 's' : ''}`,
    listen: 'Écoutez bien…',
    playSound: 'Lancer le son',
    unmuteVideo: 'Activer le son',
    youtube: 'Vidéo YouTube',
    fullscreen: 'Plein écran (F)',
    musicOn: 'Mettre la musique',
    musicOff: 'Couper la musique',
    nextTrack: 'Morceau suivant (N)',
    nextIn: (s: number) => `Suite dans ${s} s`,
    nowPlaying: (title: string, author: string) => `${title} · ${author}`,
    keys: [['Espace', 'suivant'], ['P', 'pause'], ['M', 'son'], ['F', 'plein écran']] as const,
    answered: (n: number, total: number) => `${n} / ${total} ont répondu`,
    getReady: 'Préparez-vous…',
    // what kind of question this is and what to do, shown on the TV and on the phone
    /** a brainstorm without votes is played as an open question */
    modeOf: (q: { type: string; votes?: number }) => (q.type === 'brainstorm' && q.votes === 0 ? 'Question ouverte' : t.tv.modes[q.type]!),
    modes: { quiz: 'Quiz', true_false: 'Vrai ou faux', poll: 'Sondage', slider: 'Curseur', open: 'Réponse libre', order: 'Remise en ordre', word_cloud: 'Nuage de mots', scale: 'Échelle', pin: 'Épingle', brainstorm: 'Remue-méninges' } as Record<string, string>,
    howTo: {
      quiz: 'Choisis la bonne réponse',
      quizMulti: 'Choisis toutes les bonnes réponses',
      true_false: 'Vrai ou faux ?',
      poll: 'Donne ton avis',
      pollMulti: 'Donne ton avis, plusieurs choix possibles',
      slider: 'Place le curseur sur la bonne valeur',
      open: 'Tape ta réponse',
      order: 'Remets dans le bon ordre',
      word_cloud: (n: number) => (n > 1 ? `Tape jusqu’à ${n} mots` : 'Tape un mot'),
      scale: 'Donne ta note',
      pin: 'Pose ton épingle sur la carte',
      brainstorm: (stage: 'ideas' | 'vote', maxIdeas: number, votes: number) =>
        votes === 0 ? 'Tape ta réponse' : stage === 'ideas' ? (maxIdeas > 1 ? `Tape jusqu’à ${maxIdeas} idées` : 'Tape ton idée') : votes > 1 ? `Colle tes ${votes} pastilles sur tes idées préférées` : 'Colle ta pastille sur ton idée préférée',
    },
    streakLabel: (n: number) => `${n} bonnes réponses d’affilée`,
    pinsIn: (n: number) => (n <= 1 ? 'épingle posée' : 'épingles posées'),
    ideasIn: (n: number) => (n <= 1 ? `${n} idée` : `${n} idées`),
    voted: (n: number, total: number) => `${n} / ${total} ont voté`,
    wallEmpty: 'Les idées vont apparaître ici.',
    noIdeas: 'Aucune idée cette fois.',
    tooFewIdeas: 'Pas assez d’idées pour voter.',
    ideaVotes: (n: number) => `${n} voix`,
    ideaBy: (names: string) => `par ${names}`,
    bestIdea: 'L’idée préférée',
    onPhone: 'sur ton téléphone',
    noPoints: 'Sans points',
    pinDistance: (d: number, unit: 'km' | '%') => (unit === 'km' ? `${d} km` : `${d} %`),
    pinAnswer: 'La réponse',
    pinHere: 'Ici !',
    pinClosest: (d: string) => `le plus près, à ${d}`,
    pinLeft: (n: number) => (n > 1 ? `Encore ${n} épingles…` : n === 1 ? 'Plus qu’une épingle…' : ''),
    scaleAverage: 'Moyenne',
    scaleOutOf: (max: number) => `/ ${max}`,
    scaleTop: (v: number) => `Le plus souvent : ${v}`,
    scaleTie: 'Plusieurs notes à égalité',
    npsScore: 'Score NPS',
    nps: {
      promoters: (n: number) => `${n} promoteur${n > 1 ? 's' : ''} (9 à 10)`,
      passives: (n: number) => `${n} passif${n > 1 ? 's' : ''} (7 à 8)`,
      detractors: (n: number) => `${n} détracteur${n > 1 ? 's' : ''} (0 à 6)`,
    },
    scaleVotes: (value: number, n: number) => `${value} : ${n} vote${n > 1 ? 's' : ''}`,
    noVotes: 'Aucun avis cette fois.',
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
    resumeFirst: 'Partie en pause : reprends-la pour passer à la suite.',
    end: 'Terminer la partie',
    mute: 'Couper le son',
    unmute: 'Remettre le son',
  },
  results: {
    open: 'Voir les résultats',
    back: 'Retour au podium',
    title: 'Les résultats',
    sub: (quiz: string, q: number, p: number) => `${quiz} · ${q} question${q > 1 ? 's' : ''} · ${p} joueur${p > 1 ? 's' : ''}`,
    points: 'Points',
    q: (n: number) => `Q${n}`,
    openQuestion: (n: number, title: string) => `Voir la question ${n} : ${title}`,
    found: (right: number, total: number) => `${right}/${total}`,
    foundLong: 'ont trouvé',
    cell: { right: 'juste', partial: 'à moitié', wrong: 'faux', none: 'pas répondu' } as Record<string, string>,
    hardest: 'La question qui a tout cassé',
    hardestLine: (right: number, total: number) => (right === 0 ? `Personne n’a trouvé sur ${total}.` : `${right} sur ${total} seulement.`),
    fastest: 'Gâchette la plus rapide',
    fastestLine: (s: string) => `${s} en moyenne sur ses bonnes réponses`,
    streak: 'Prix de la constance',
    streakLine: (n: number) => `Faux ${n} fois d’affilée, et toujours là.`,
    focusTop: (i: number, n: number) => `Retour sur la partie · question ${i} / ${n}`,
    questionN: (n: number) => `Question ${n}`,
    answer: 'Bonne réponse',
    noAnswer: 'Pas répondu',
    prev: 'Question précédente',
    prevShort: 'Précédente',
    next: 'Question suivante',
    grid: 'Vue d’ensemble',
    keys: [['←', 'précédente'], ['→', 'suivante'], ['Échap', 'vue d’ensemble']] as const,
    gridKeys: [['Espace', 'première question'], ['Échap', 'podium']] as const,
    fastestPill: 'le plus rapide',
    players: (n: number) => `${n} joueur${n > 1 ? 's' : ''}`,
    moreNames: (n: number) => `+ ${n}`,
    opinion: { poll: 'Sondage', cloud: 'Nuage de mots', scale: 'Échelle', brainstorm: 'Remue-méninges', pin: 'Épingle d’avis' } as Record<string, string>,
    ideasCount: (n: number) => (n <= 1 ? `${n} idée` : `${n} idées`),
    seeWho: 'Qui a répondu quoi',
    seeTally: 'Voir le résultat',
    answeredLong: 'ont répondu',
    votes: (n: number) => `${n} vote${n > 1 ? 's' : ''}`,
    moreAnswers: (n: number) => `+ ${n} autre${n > 1 ? 's' : ''} réponse${n > 1 ? 's' : ''}`,
    noWords: 'Personne n’a répondu.',
    noIdeas: 'Aucune idée.',
  },
  reactions: {
    label: 'Réagir sur la TV',
    send: (emoji: string) => `Envoyer ${emoji} sur la TV`,
    setting: 'Réactions des joueurs sur la TV',
  },
  remote: {
    music: 'Musique de fond',
    nextTrack: 'Suivant',
    title: 'Télécommande',
    who: 'Qui a trouvé',
    firstQuestion: 'Voir la question 1',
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
    },
    players: (n: number) => (n <= 1 ? `${n} joueur` : `${n} joueurs`),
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
    pinsLive: (n: number) => (n <= 1 ? `${n} épingle, les plus proches` : `${n} épingles, les plus proches`),
    cloudWords: (n: number) => (n <= 1 ? `${n} mot` : `${n} mots différents`),
    ideasLive: (n: number) => (n <= 1 ? `${n} idée sur le mur` : `${n} idées sur le mur`),
    voteRound: 'Tour de vote',
    ideaRound: 'Tour des idées',
    skipToVote: 'Passer au vote',
    authorsShow: 'Montrer les auteurs',
    authorsHide: 'Cacher les auteurs',
    authorsHint: 'Les noms apparaissent sous chaque idée sur la TV.',
    perfectOrder: (n: number) => (n <= 1 ? `${n} ordre parfait` : `${n} ordres parfaits`),
    liveStandings: 'Classement',
    more: 'Réglages',
    mute: 'Couper le son',
    unmute: 'Remettre le son',
    requests: (n: number) => (n <= 1 ? 'Veut rejoindre la partie' : `${n} veulent rejoindre la partie`),
    accept: 'Accepter',
    refuse: 'Refuser',
    autoAdmit: 'Accepter automatiquement les nouveaux joueurs',
    lateScore: 'Points des joueurs arrivés en cours',
    lateScores: { last: 'Comme le dernier', zero: '0 point' },
  },
  mode: { toLight: 'Passer en mode clair', toDark: 'Passer en mode sombre' },
  themes: { classique: 'Classique', pastel: 'Pastel', stade: 'Stade de nuit', riso: 'Risographie', sobre: 'Sobre', copie: 'Copie corrigée', tableau: 'École : tableau noir', trousse: 'École : trousse', noel: 'Noël', anniversaire: 'Anniversaire', surprise: 'Surprise', nouvelan: 'Nouvel An', halloween: 'Halloween', boite: 'Boîte de nuit', arcade: 'Salle d’arcade' },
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
