/** Réglages d'affichage. Ils ne changent rien à la simulation. */
export const display = {
  targetColumns: 160,
  /** Sur un écran très large, les cellules rétrécissent pour garder au moins ce nombre de rangées. */
  minRows: 50,
  minCellWidth: 5,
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
