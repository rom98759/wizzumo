/** Editor-only texts for the cards of the type grid and slide layouts: kept out of `fr.ts`, which the player bundle loads. */
export const cards = {
  cardNames: { nps: 'Échelle NPS', pin_opinion: 'Épingle d’avis', open_opinion: 'Question ouverte', content: 'Classique', title_slide: 'Grand titre', list_slide: 'Liste à puces', quote_slide: 'Citation', image_slide: 'Grande image', video_slide: 'Vidéo' } as Record<string, string>,
  cardHelp: {
    nps: 'De 0 à 10 : la TV calcule le NPS (promoteurs moins détracteurs).',
    pin_opinion: 'Pas de points : chacun pose son épingle, la TV montre toutes les épingles.',
    open_opinion: 'Pas de points : chacun répond en quelques mots, toutes les réponses s’affichent sur la TV.',
    title_slide: 'Un grand titre et un sous-titre, pour ouvrir une partie ou une manche.',
    list_slide: 'Un titre et des points, un par ligne.',
    quote_slide: 'Une citation et son auteur.',
    image_slide: 'Une image en grand, avec une légende.',
    video_slide: 'Une vidéo en grand, avec une légende.',
  } as Record<string, string>,
  layoutFields: {
    classic: { title: 'Titre de la diapo', body: 'Texte (facultatif)' },
    title: { title: 'Grand titre', body: 'Sous-titre (facultatif)' },
    list: { title: 'Titre de la liste', body: 'Points' },
    quote: { title: 'Auteur', body: 'La citation' },
    media: { title: 'Légende (facultatif)', body: 'Texte' },
  },
  bulletN: (n: number) => `Point ${n}`,
  bulletPlaceholder: 'Un point',
  addBullet: 'Ajouter un point',
  /** the line under the TV slide, when a card needs its own */
  tvHint: { pin_opinion: 'Choisis la carte ou l’image ; les joueurs y posent leur épingle, sans bonne réponse.', open_opinion: 'Écris la question ; chaque joueur répond en quelques mots, les réponses forment un mur sur la TV.' } as Record<string, string>,
  pinOpinionHint: 'Exemple : les épingles des joueurs s’afficheront ici.',
  /** made-up pins for the editor, in 0..1 of the board */
  pinSample: [[0.32, 0.3], [0.45, 0.42], [0.6, 0.35], [0.38, 0.62], [0.55, 0.7], [0.5, 0.52]] as [number, number][],
  openOpinionHint: 'Exemple : les réponses des joueurs s’afficheront ici.',
};
