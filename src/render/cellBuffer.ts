import { display } from '../config/display';
import { glyphIndex, glyphs } from './glyphs';
import { rainbowTint, tints, type Tint } from './palette';

export { tints, type Tint };

/**
 * Grille de caractères à afficher. Chaque cellule regroupe un glyphe (bits 0 à 7),
 * une luminosité (bits 8 à 11) et une teinte (bits 12 à 15).
 */
export interface CellBuffer {
  readonly columns: number;
  readonly rows: number;
  readonly cells: Uint16Array;
}

const brightest = display.shadeLevels - 1;
/** Vide noir et opaque. La valeur 0 est aussi un vide, mais transparent sur le calque des textes. */
const opaqueBlank = 1 << 8;

export function createCellBuffer(columns: number, rows: number): CellBuffer {
  return { columns, rows, cells: new Uint16Array(columns * rows) };
}

/** `brightness` va de 0 (noir) à 1 (pleine lumière). */
export function packCell(glyph: number, brightness: number, tint: Tint = tints.gray): number {
  const shade = Math.round(Math.max(0, Math.min(1, brightness)) * brightest);
  // Un caractère noir équivaut à un vide : même valeur, donc pas de redessin inutile.
  return shade === 0 || glyph === 0 ? 0 : (tint << 12) | (shade << 8) | glyph;
}

export function drawText(
  buffer: CellBuffer,
  column: number,
  row: number,
  content: string,
  brightness = 1,
  tint: Tint = tints.gray,
): void {
  if (row < 0 || row >= buffer.rows) return;
  [...content].forEach((character, index) => {
    const x = column + index;
    if (x < 0 || x >= buffer.columns) return;
    const cell = packCell(glyphIndex(character), brightness, tint);
    // Les espaces d'un texte sont opaques, sinon le décor apparaît entre les mots.
    buffer.cells[row * buffer.columns + x] = cell === 0 ? opaqueBlank : cell;
  });
}

export function drawCenteredText(
  buffer: CellBuffer,
  row: number,
  content: string,
  brightness = 1,
  tint: Tint = tints.gray,
): void {
  const column = Math.floor((buffer.columns - [...content].length) / 2);
  drawText(buffer, column, row, content, brightness, tint);
}

/** Texte dont chaque lettre a sa couleur. `phase` fait défiler l'arc-en-ciel. */
export function drawRainbowText(
  buffer: CellBuffer,
  column: number,
  row: number,
  content: string,
  phase: number,
): void {
  [...content].forEach((character, index) => {
    drawText(buffer, column + index, row, character, 1, rainbowTint(index / 24 - phase));
  });
}

/** Assombrit tout le décor, pour qu'un texte reste lisible par-dessus. */
export function dimBuffer(buffer: CellBuffer, factor: number): void {
  for (let index = 0; index < buffer.cells.length; index += 1) {
    const cell = buffer.cells[index] ?? 0;
    const brightness = ((cell >> 8) & 15) / brightest;
    buffer.cells[index] = packCell(cell & 0xff, brightness * factor, (cell >> 12) as Tint);
  }
}

/**
 * Teinte les bords de l'image, pour une blessure ou un soin. `strength` va de 0 à 1.
 * Une fonction peut donner la teinte selon la position, de -1 à 1 sur chaque axe.
 * Avec `keepsColors`, ce qui est déjà coloré le reste : un bug doit rester rouge.
 */
export function drawTintedBorder(
  buffer: CellBuffer,
  strength: number,
  tint: Tint | ((x: number, y: number) => Tint),
  keepsColors = false,
): void {
  if (strength <= 0) return;
  const { cells, columns, rows } = buffer;
  const glyph = glyphIndex(':');
  for (let row = 0; row < rows; row += 1) {
    const vertical = Math.abs(row / rows - 0.5) * 2;
    for (let column = 0; column < columns; column += 1) {
      const horizontal = Math.abs(column / columns - 0.5) * 2;
      const edge = (Math.max(vertical, horizontal) - 1 + strength * 0.45) * 2.5;
      if (edge <= 0) continue;
      const cell = cells[row * columns + column] ?? 0;
      if (keepsColors && cell >> 12 !== tints.gray) continue;
      const brightness = Math.max(((cell >> 8) & 15) / brightest, Math.min(0.8, edge));
      cells[row * columns + column] = packCell(
        (cell & 0xff) || glyph,
        brightness,
        typeof tint === 'number' ? tint : tint((column / columns - 0.5) * 2, (row / rows - 0.5) * 2),
      );
    }
  }
}

/** Pose un fond noir opaque derrière un texte. */
export function clearArea(
  buffer: CellBuffer,
  column: number,
  row: number,
  width: number,
  height: number,
): void {
  for (let y = Math.max(0, row); y < Math.min(buffer.rows, row + height); y += 1) {
    const from = Math.max(0, column);
    const to = Math.min(buffer.columns, column + width);
    if (to > from) buffer.cells.fill(opaqueBlank, y * buffer.columns + from, y * buffer.columns + to);
  }
}

/** Convertit l'image en texte brut, pour les tests. */
export function readText(buffer: CellBuffer): string {
  const lines: string[] = [];
  for (let row = 0; row < buffer.rows; row += 1) {
    let line = '';
    for (let column = 0; column < buffer.columns; column += 1) {
      line += glyphs[(buffer.cells[row * buffer.columns + column] ?? 0) & 0xff] ?? ' ';
    }
    lines.push(line);
  }
  return lines.join('\n');
}
