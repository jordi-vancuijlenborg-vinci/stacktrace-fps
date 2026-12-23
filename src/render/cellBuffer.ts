import { display } from '../config/display';
import { glyphIndex, glyphs } from './glyphs';

/** Grille de caractères à afficher. Chaque cellule regroupe un glyphe (8 bits bas) et un niveau de gris. */
export interface CellBuffer {
  readonly columns: number;
  readonly rows: number;
  readonly cells: Uint16Array;
}

const brightest = display.shadeLevels - 1;

export function createCellBuffer(columns: number, rows: number): CellBuffer {
  return { columns, rows, cells: new Uint16Array(columns * rows) };
}

/** `brightness` va de 0 (noir) à 1 (blanc). */
export function packCell(glyph: number, brightness: number): number {
  const shade = Math.round(Math.max(0, Math.min(1, brightness)) * brightest);
  // Un caractère noir équivaut à un vide : même valeur, donc pas de redessin inutile.
  return shade === 0 || glyph === 0 ? 0 : (shade << 8) | glyph;
}

export function drawText(
  buffer: CellBuffer,
  column: number,
  row: number,
  content: string,
  brightness = 1,
): void {
  if (row < 0 || row >= buffer.rows) return;
  [...content].forEach((character, index) => {
    const x = column + index;
    if (x < 0 || x >= buffer.columns) return;
    buffer.cells[row * buffer.columns + x] = packCell(glyphIndex(character), brightness);
  });
}

export function drawCenteredText(
  buffer: CellBuffer,
  row: number,
  content: string,
  brightness = 1,
): void {
  drawText(buffer, Math.floor((buffer.columns - [...content].length) / 2), row, content, brightness);
}

/** Assombrit toute l'image, pour qu'un texte reste lisible par-dessus. */
export function dimBuffer(buffer: CellBuffer, factor: number): void {
  for (let index = 0; index < buffer.cells.length; index += 1) {
    const cell = buffer.cells[index] ?? 0;
    buffer.cells[index] = packCell(cell & 0xff, ((cell >> 8) / brightest) * factor);
  }
}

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
    if (to > from) buffer.cells.fill(0, y * buffer.columns + from, y * buffer.columns + to);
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
