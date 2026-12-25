import { describe, expect, it } from 'vitest';
import { packCell } from '../src/render/cellBuffer';
import { createColorRamps, rainbowTint, tints } from '../src/render/palette';

const ramps = createColorRamps();
/** Rouge, vert et bleu d'une teinte, en pleine lumière par défaut. */
const colorOf = (tint: number, gray = 255): number[] => {
  const color = ramps[tint * 256 + gray] ?? 0;
  return [color & 255, (color >> 8) & 255, (color >> 16) & 255];
};

describe('palette', () => {
  it('a une couleur opaque pour chacune des 16 teintes possibles', () => {
    expect(ramps).toHaveLength(16 * 256);
    expect(ramps.every((color) => color >>> 24 === 255)).toBe(true);
  });

  it('garde le gris neutre et le noir noir', () => {
    expect(colorOf(tints.gray, 120)).toEqual([120, 120, 120]);
    for (let tint = 0; tint < 16; tint += 1) expect(colorOf(tint, 0)).toEqual([0, 0, 0]);
  });

  it('parcourt l’arc-en-ciel en boucle, sans jamais tomber sur une teinte réservée', () => {
    const hues = Array.from({ length: 48 }, (_, index) => rainbowTint((index + 0.5) / 12 - 2));
    expect(new Set(hues).size).toBe(12);
    expect(Math.min(...hues)).toBeGreaterThan(tints.gold);
    expect(hues.slice(0, 12)).toEqual(hues.slice(12, 24));
    const colors = new Set(hues.map((hue) => colorOf(hue).join()));
    expect(colors.size).toBe(12);
  });

  it('tient dans une cellule de 16 bits', () => {
    expect(packCell(255, 1, 15)).toBe(0xffff);
  });
});
