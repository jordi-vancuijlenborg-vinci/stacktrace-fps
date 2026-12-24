import { display } from '../config/display';

/** Le jeu est monochrome. Le rouge est réservé aux bugs et au danger, le vert aux soins, l'or à l'étoile. */
export const tints = { gray: 0, red: 1, green: 2, gold: 3 } as const;
/** Une cellule réserve quatre bits à la teinte. Les douze dernières forment l'arc-en-ciel. */
export type Tint = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15;

const firstHue = 4;
const hueCount = 12;
const opaque = 0xff000000;

type Color = readonly [red: number, green: number, blue: number];

/** Teinte de l'arc-en-ciel. `position` vaut 1 pour un tour complet, et peut dépasser. */
export function rainbowTint(position: number): Tint {
  const hue = Math.floor((position - Math.floor(position)) * hueCount) % hueCount;
  return (firstHue + hue) as Tint;
}

/** Couleur vive, sur un tour du cercle chromatique. Un peu de blanc garde le bleu lisible sur fond noir. */
function createHue(turn: number): Color {
  const channel = (offset: number): number => {
    const distance = Math.abs((((turn + offset) % 1) + 1) % 1 - 0.5) * 6;
    return display.rainbowFade + (1 - display.rainbowFade) * Math.max(0, Math.min(1, distance - 1));
  };
  return [channel(0), channel(-1 / 3), channel(-2 / 3)];
}

const faded = display.tintFade;
/** Part de rouge, de vert et de bleu de chaque teinte. */
const colors: readonly Color[] = [
  [1, 1, 1],
  [1, faded, faded],
  [faded, 1, faded],
  [1, 0.77, 0.18],
  ...Array.from({ length: hueCount }, (_, hue) => createHue(hue / hueCount)),
];

/**
 * Couleur finale de chaque teinte, pour chaque niveau de gris : la case `teinte * 256 + gris`.
 * Les glyphes ne sont ainsi dessinés qu'une fois, en gris, quel que soit le nombre de teintes.
 */
export function createColorRamps(): Uint32Array {
  const ramps = new Uint32Array(colors.length * 256);
  colors.forEach(([red, green, blue], tint) => {
    for (let gray = 0; gray < 256; gray += 1) {
      const channels = Math.round(blue * gray) * 65536 + Math.round(green * gray) * 256 + Math.round(red * gray);
      // Octets dans l'ordre alpha, bleu, vert, rouge.
      ramps[tint * 256 + gray] = opaque + channels;
    }
  });
  return ramps;
}
