import { display } from '../config/display';
import { createCellBuffer, type CellBuffer } from './cellBuffer';
import { glyphs } from './glyphs';

export interface Screen {
  readonly buffer: CellBuffer;
  /** Hauteur d'une cellule divisée par sa largeur. */
  readonly cellAspect: number;
  /** Affiche l'image et renvoie le nombre de cellules redessinées. */
  present(): number;
}

function getContext(canvas: HTMLCanvasElement, isRead = false): CanvasRenderingContext2D {
  const context = canvas.getContext('2d', { alpha: false, willReadFrequently: isRead });
  if (context === null) throw new Error('Canvas 2D indisponible');
  return context;
}

/**
 * Dessine chaque glyphe dans chaque niveau de gris, puis renvoie les pixels.
 * Les tuiles se suivent en mémoire : la tuile n commence à `n * largeur * hauteur`.
 */
function createGlyphAtlas(cellWidth: number, cellHeight: number): Uint32Array {
  const canvas = document.createElement('canvas');
  canvas.width = cellWidth;
  canvas.height = cellHeight;
  const context = getContext(canvas, true);
  context.font = `600 100px ${display.fontFamily}`;
  const fontSize = (cellWidth / context.measureText('M').width) * 100;
  context.font = `600 ${fontSize}px ${display.fontFamily}`;
  const capital = context.measureText('M');
  const baseline = Math.round((cellHeight + capital.actualBoundingBoxAscent) / 2);

  const tileSize = cellWidth * cellHeight;
  const atlas = new Uint32Array(display.shadeLevels * glyphs.length * tileSize);
  for (let shade = 0; shade < display.shadeLevels; shade += 1) {
    const level = Math.round(255 * (shade / (display.shadeLevels - 1)));
    [...glyphs].forEach((glyph, index) => {
      context.fillStyle = '#000';
      context.fillRect(0, 0, cellWidth, cellHeight);
      context.fillStyle = `rgb(${level} ${level} ${level})`;
      context.fillText(glyph, 0, baseline);
      const { data } = context.getImageData(0, 0, cellWidth, cellHeight);
      atlas.set(new Uint32Array(data.buffer), (shade * glyphs.length + index) * tileSize);
    });
  }
  return atlas;
}

/** Ajuste le canvas à la zone disponible, en pixels réels de l'écran. */
export function createScreen(canvas: HTMLCanvasElement, cssWidth: number, cssHeight: number): Screen {
  // Au-delà d'une certaine taille, l'image est calculée plus petite puis agrandie par le navigateur.
  const deviceRatio = window.devicePixelRatio || 1;
  const largestRatio = Math.sqrt(display.maxPixels / Math.max(1, cssWidth * cssHeight));
  const pixelRatio = Math.min(deviceRatio, largestRatio);
  const width = Math.max(1, Math.floor(cssWidth * pixelRatio));
  const height = Math.max(1, Math.floor(cssHeight * pixelRatio));
  const byWidth = width / display.targetColumns;
  const byHeight = height / (display.minRows * display.cellAspect);
  const cellWidth = Math.max(display.minCellWidth, Math.floor(Math.min(byWidth, byHeight)));
  const cellHeight = Math.round(cellWidth * display.cellAspect);
  const columns = Math.max(1, Math.floor(width / cellWidth));
  const rows = Math.max(1, Math.floor(height / cellHeight));

  canvas.width = columns * cellWidth;
  canvas.height = rows * cellHeight;
  canvas.style.width = `${canvas.width / pixelRatio}px`;
  canvas.style.height = `${canvas.height / pixelRatio}px`;

  const context = getContext(canvas);
  const atlas = createGlyphAtlas(cellWidth, cellHeight);
  const buffer = createCellBuffer(columns, rows);
  const image = context.createImageData(canvas.width, canvas.height);
  const pixels = new Uint32Array(image.data.buffer);
  const stride = canvas.width;
  const tileSize = cellWidth * cellHeight;
  // Aucune cellule n'a cette valeur : la première image est donc dessinée en entier.
  const shown = new Uint16Array(buffer.cells.length).fill(0xffff);

  const copyTile = (cell: number, column: number, row: number): void => {
    let source = ((cell >> 8) * glyphs.length + (cell & 0xff)) * tileSize;
    let target = row * cellHeight * stride + column * cellWidth;
    for (let y = 0; y < cellHeight; y += 1) {
      for (let x = 0; x < cellWidth; x += 1) pixels[target + x] = atlas[source + x] ?? 0;
      source += cellWidth;
      target += stride;
    }
  };

  return {
    buffer,
    cellAspect: cellHeight / cellWidth,
    present() {
      const { cells } = buffer;
      let drawn = 0;
      let firstRow = rows;
      let lastRow = -1;
      for (let row = 0; row < rows; row += 1) {
        for (let column = 0; column < columns; column += 1) {
          const index = row * columns + column;
          const cell = cells[index] ?? 0;
          if (cell === shown[index]) continue;
          shown[index] = cell;
          copyTile(cell, column, row);
          drawn += 1;
          firstRow = Math.min(firstRow, row);
          lastRow = row;
        }
      }
      if (drawn > 0) {
        const top = firstRow * cellHeight;
        context.putImageData(image, 0, 0, 0, top, stride, (lastRow - firstRow + 1) * cellHeight);
      }
      return drawn;
    },
  };
}
