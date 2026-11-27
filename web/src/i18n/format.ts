const points = new Intl.NumberFormat('fr-FR');
const seconds = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** 2610 → "2 610" (narrow no-break space, as French typography wants) */
export const formatPoints = (n: number): string => points.format(Math.round(n));
/** 2100 ms → "2,1 s" */
export const formatSeconds = (ms: number): string => `${seconds.format(ms / 1000)} s`;
export const formatRank = (n: number): string => (n === 1 ? '1er' : `${n}e`);
