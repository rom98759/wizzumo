import type { Award, Fact } from '../../../shared/protocol.ts';
import { formatSeconds } from './format.ts';

/** Every UI string lives here so the app can be translated later. */
export const t = {
  appName: 'Kahoot Local',
  notFound: { title: 'Page introuvable', body: "Cette adresse ne mène nulle part. Pour jouer, ouvre la page d'accueil.", action: "Aller à l'accueil" },
  loading: 'Chargement…',
} as const;

/** A funny line split around its keyword, which the screens show in the accent colour. */
export type Line = { before: string; highlight: string; after: string };

type Name = (id: string) => string;

export function factLine(fact: Fact, name: Name): Line {
  switch (fact.kind) {
    case 'overtake':
      return { before: `${name(fact.playerId)} double `, highlight: name(fact.overtakenId), after: '. Sans clignotant.' };
    case 'streak':
      return { before: `${name(fact.playerId)} enchaîne `, highlight: `${fact.count} bonnes réponses`, after: '. Quelqu’un peut l’arrêter ?' };
    case 'coldStreak':
      return { before: `${name(fact.playerId)} en est à `, highlight: `${fact.count} ratés`, after: ' d’affilée. Courage.' };
    case 'fastest':
      return { before: `${name(fact.playerId)} a dégainé en `, highlight: formatSeconds(fact.ms), after: '. Et c’était juste.' };
    case 'lonely':
      return { before: 'Une seule personne a trouvé : ', highlight: name(fact.playerId), after: '. Applaudissez.' };
    case 'nobody':
      return { before: '', highlight: 'Personne', after: ' n’a trouvé. On fait comme si de rien n’était.' };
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
