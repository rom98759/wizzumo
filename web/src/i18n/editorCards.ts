/** Editor-only texts for the cards of the type grid and slide layouts: kept out of `fr.ts`, which the player bundle loads. */
export const cards = {
  cardNames: { nps: 'Échelle NPS', open_opinion: 'Question ouverte', content: 'Classique', title_slide: 'Grand titre', list_slide: 'Liste à puces', quote_slide: 'Citation', image_slide: 'Grande image', video_slide: 'Vidéo' } as Record<string, string>,
  cardHelp: {
    nps: 'De 0 à 10 : la TV calcule le NPS (promoteurs moins détracteurs).',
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
  tvHint: { open_opinion: 'Écris la question ; chaque joueur répond en quelques mots, les réponses forment un mur sur la TV.' } as Record<string, string>,
  openOpinionHint: 'Exemple : les réponses des joueurs s’afficheront ici.',
};
