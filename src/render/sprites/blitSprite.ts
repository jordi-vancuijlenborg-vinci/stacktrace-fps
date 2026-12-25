import { packCell, tints, type CellBuffer, type Tint } from '../cellBuffer';
import { glyphForLuminance } from '../glyphs';
import { hashNoise } from '../textures';
import { materials, type SpriteFrame } from './painter';

export interface SpritePlacement {
  centerColumn: number;
  bottomRow: number;
  columns: number;
  rows: number;
  /** Couleur du corps. Les parties blanches n'en dépendent pas. */
  tint: Tint;
  /** Couleur des parties blanches, selon la cellule. Grises par défaut. */
  paint?: (column: number, row: number) => Tint;
  /** Lumière reçue, de 0 à 1. */
  light: number;
  /** Masquage par les murs. Absent pour l'arme, toujours au premier plan. */
  occlusion?: { depths: Float32Array; depth: number };
  /** En dessous de 1, des caractères disparaissent au hasard. */
  visibility?: number;
  /** De 0 (intact) à 1 (entièrement désagrégé). */
  dissolve?: number;
  /** Éclair blanc quand l'ennemi est touché. */
  isFlashing?: boolean;
  /** Change le motif aléatoire : l'heure pour scintiller, une constante pour rester fixe. */
  seed?: number;
}

export function blitSprite(buffer: CellBuffer, sprite: SpriteFrame, placement: SpritePlacement): void {
  const { dissolve = 0, isFlashing = false, light, occlusion, paint, seed = 0, visibility = 1 } = placement;
  if (placement.columns < 1 || placement.rows < 1) return;
  let frame = sprite;
  while (frame.smaller !== null && frame.size > placement.columns * 1.5) frame = frame.smaller;

  const left = placement.centerColumn - placement.columns / 2;
  const top = placement.bottomRow - placement.rows;
  const firstColumn = Math.max(0, Math.ceil(left - 0.5));
  const lastColumn = Math.min(buffer.columns, Math.ceil(left + placement.columns - 0.5));
  const firstRow = Math.max(0, Math.ceil(top - 0.5));
  const lastRow = Math.min(buffer.rows, Math.ceil(placement.bottomRow - 0.5));

  for (let column = firstColumn; column < lastColumn; column += 1) {
    if (occlusion !== undefined && (occlusion.depths[column] ?? 0) <= occlusion.depth) continue;
    const x = Math.min(frame.size - 1, Math.floor(((column + 0.5 - left) / placement.columns) * frame.size));
    for (let row = firstRow; row < lastRow; row += 1) {
      const y = Math.min(frame.size - 1, Math.floor(((row + 0.5 - top) / placement.rows) * frame.size));
      const material = frame.materials[y * frame.size + x];
      if (material === materials.none) continue;
      if (dissolve > 0 && hashNoise(x, y, seed) < dissolve) continue;
      if (visibility < 1 && hashNoise(column, row, seed) > visibility) continue;

      const tone = isFlashing ? 1 : (frame.tones[y * frame.size + x] ?? 0);
      const isBody = material === materials.body && !isFlashing;
      const glyph = tone < 0.04 ? 0 : glyphForLuminance(0.12 + tone * (0.5 + 0.38 * light));
      buffer.cells[row * buffer.columns + column] = packCell(
        glyph,
        (0.3 + 0.7 * tone) * light * (0.4 + 0.6 * visibility),
        isBody ? placement.tint : (paint?.(column, row) ?? tints.gray),
      );
    }
  }
}
