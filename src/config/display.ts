export type Precision = 'low' | 'normal' | 'high' | 'max';

/** Colonnes de caractères pour le décor. Plus il y en a, plus l'image est fine. */
const precisionColumns: Readonly<Record<Precision, number>> = {
  low: 120,
  normal: 160,
  high: 230,
  max: 320,
};
const defaultPrecision: Precision = 'high';

/** Réglages d'affichage. Ils ne changent rien à la simulation. */
export const display = {
  precisionColumns,
  defaultPrecision,
  /** Les textes gardent la même taille, quelle que soit la précision du décor. */
  interfaceColumns: 160,
  /** Rangées minimales par colonne : sur un écran très large, les cellules rétrécissent. */
  minRowsPerColumn: 0.31,
  minCellWidth: 4,
  /** Durée d'affichage d'un message bref, en millisecondes. */
  noticeMs: 1600,
  /** Nombre maximal de pixels calculés par image, pour rester fluide en 4K. */
  maxPixels: 4_000_000,
  /** Hauteur d'une cellule par rapport à sa largeur. */
  cellAspect: 1.7,
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace',
  shadeLevels: 16,
  /** Hauteur, en fraction d'écran, d'un mur situé à une case. */
  wallScale: 1.1,
  /** Distance à laquelle la lumière est divisée par deux. */
  lightFalloff: 5.5,
  ambientLight: 0.05,
  headBob: { heightRows: 0.55, stepLength: 1.5 },
} as const;
