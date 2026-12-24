import { display } from '../config/display';

const faded = display.tintFade;
const opaque = 0xff000000;

/** Part de rouge, de vert et de bleu de chaque teinte, dans l'ordre de `tints`. */
const colors: readonly (readonly [number, number, number])[] = [
  [1, 1, 1],
  [1, faded, faded],
  [faded, 1, faded],
];

/**
 * Couleur finale de chaque teinte, pour chaque niveau de gris : la case `teinte * 256 + gris`.
 * Les glyphes ne sont ainsi dessinés qu'une fois, en gris, quel que soit le nombre de teintes.
 */
export function createColorRamps(): Uint32Array {
  const ramps = new Uint32Array(colors.length * 256);
  colors.forEach((parts, tint) => {
    for (let gray = 0; gray < 256; gray += 1) {
      const [red, green, blue] = parts.map((part) => Math.round(part * gray)) as [number, number, number];
      // Octets dans l'ordre alpha, bleu, vert, rouge.
      ramps[tint * 256 + gray] = opaque | (blue << 16) | (green << 8) | red;
    }
  });
  return ramps;
}
