// Cadre logique fixe utilisé pour rendre les miniatures : on rend la slide à cette
// taille "naturelle" puis on la réduit avec un CSS transform: scale() pour obtenir
// un rendu fidèle (mêmes proportions que le vrai écran host) à taille miniature.
export const THUMB_LOGICAL_WIDTH = 960;
export const THUMB_LOGICAL_HEIGHT = 540;
export const THUMB_DISPLAY_WIDTH = 200;
export const THUMB_SCALE = THUMB_DISPLAY_WIDTH / THUMB_LOGICAL_WIDTH;

export const ANSWER_COLORS = ['red', 'blue', 'yellow', 'green', 'teal', 'pink'];
