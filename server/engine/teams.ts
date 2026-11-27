export type Team = { id: string; name: string; color: string };

export const MAX_TEAMS = 12;

export const TEAM_PRESETS: { name: string; color: string }[] = [
  { name: 'Les Licornes', color: '#e11d74' },
  { name: 'Les Patates', color: '#ca8a04' },
  { name: 'Les Ninjas', color: '#334155' },
  { name: 'Les Raclettes', color: '#ea580c' },
  { name: 'Les Pingouins', color: '#0284c7' },
  { name: 'Les Cactus', color: '#16a34a' },
  { name: 'Les Fusées', color: '#dc2626' },
  { name: 'Les Lamas', color: '#9333ea' },
  { name: 'Les Croissants', color: '#d97706' },
  { name: 'Les Dragons', color: '#059669' },
  { name: 'Les Crêpes', color: '#db2777' },
  { name: 'Les Tontons', color: '#2563eb' },
];

/** Average, so a big team is not favoured just by its size. */
export function teamScore(memberScores: number[]): number {
  if (memberScores.length === 0) return 0;
  return Math.round(memberScores.reduce((a, b) => a + b, 0) / memberScores.length);
}
