export type Precision = 'low' | 'normal' | 'high' | 'max';

/** Colonnes de caractères pour le décor. Plus il y en a, plus l'image est fine. */
const precisionColumns: Readonly<Record<Precision, number>> = {
  low: 120,
  normal: 160,
  high: 230,
  max: 320,
};
const defaultPrecision: Precision = 'high';

export interface CellFont {
  readonly family: string;
  readonly weight: number;
  /**
   * Pour une police dessinée pixel par pixel : taille d'une cellule, position de la ligne de base
   * et corps, en pixels de la police. Elle reste nette car elle n'est agrandie que d'un nombre entier.
   */
  readonly pixelGrid?: { width: number; height: number; baseline: number; size: number };
}

const systemFonts = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace';
/** Le décor garde la police du système, dont les symboles forment un dégradé régulier. */
const worldFont: CellFont = { family: systemFonts, weight: 600 };
const interfaceFont: CellFont = {
  family: `Monocraft, ${systemFonts}`,
  weight: 400,
  pixelGrid: { width: 6, height: 12, baseline: 10, size: 9 },
};

/** Réglages d'affichage. Ils ne changent rien à la simulation. */
export const display = {
  precisionColumns,
  defaultPrecision,
  /** Les textes gardent la même taille, quelle que soit la précision du décor. */
  interfaceColumns: 160,
  /** Sur un téléphone, il n'y a qu'un message court : il s'affiche en grand. */
  touchColumns: { portrait: 54, landscape: 100 },
  /** Rangées minimales par colonne : sur un écran très large, les cellules rétrécissent. */
  minRowsPerColumn: 0.31,
  minCellWidth: 4,
  effects: {
    shake: { consoleLog: 0.3, tryCatch: 1.1, revert: 1.6, bossPhase: 1.4, bossDeath: 2.2, hit: 0.35, kill: 0.75, hurt: 1 },
    shakeDecay: 8,
    recoil: { consoleLog: 1, tryCatch: 2.4 },
    recoilDecay: 13,
    /** Vitesse à laquelle une arme remonte après un changement. */
    raiseDecay: 9,
    flashSeconds: 0.075,
    /** Vitesse à laquelle le rouge quitte le bord de l'écran. */
    hurtDecay: 1.7,
    healDecay: 2.2,
    deathSeconds: 0.65,
    labelSeconds: 0.7,
    logSeconds: 4.5,
    maxLogLines: 5,
    bannerSeconds: 3.4,
    /** Part de la secousse gardée quand l'arme tire toute seule : vingt secondes, c'est long. */
    automaticShake: 0.4,
    /** Tours de l'arc-en-ciel par seconde. */
    rainbowSpeed: 0.55,
    /** Clignotements par seconde quand l'étoile s'achève. Au-delà de trois, l'effet deviendrait gênant. */
    starBlinks: 2.5,
    starNoticeSeconds: 2.8,
  },
  /** Durée d'affichage d'un message bref, en millisecondes. */
  noticeMs: 1600,
  levelNoticeMs: 3200,
  /** Délai avant de pouvoir relancer la partie après la fin d'une partie, en millisecondes. */
  deathDelayMs: 700,
  /** Délai avant de pouvoir confirmer un redémarrage, en millisecondes. */
  confirmDelayMs: 400,
  /** Nombre maximal de pixels calculés par image, pour rester fluide en 4K. */
  maxPixels: 4_000_000,
  /** Hauteur d'une cellule par rapport à sa largeur. */
  cellAspect: 1.7,
  worldFont,
  interfaceFont,
  shadeLevels: 16,
  /** Part des autres couleurs gardée dans le rouge et dans le vert. */
  tintFade: 0.17,
  /** Part de blanc dans l'arc-en-ciel. */
  rainbowFade: 0.22,
  projectiles: { size: 0.62, elevation: 0.12 },
  pickups: {
    sizes: { health: 0.4, outdatedDoc: 0.42, freshDoc: 0.42, tryCatch: 0.62, ammo: 0.36, gitRevert: 0.56, star: 0.6, key: 0.42 },
    elevation: 0.16,
    hover: 0.035,
    turnsPerSecond: 0.42,
  },
  /** Épaisseur, en cases, de l'anneau de lumière d'un `git revert`. */
  revertRing: 1.4,
  /** Hauteur, en fraction d'écran, d'un mur situé à une case. */
  wallScale: 1.1,
  /** Distance à laquelle la lumière est divisée par deux. */
  lightFalloff: 5.5,
  ambientLight: 0.05,
  /** Hauteur en fraction d'écran, longueur en cases. */
  headBob: { height: 0.0102, stepLength: 1.5 },
} as const;
