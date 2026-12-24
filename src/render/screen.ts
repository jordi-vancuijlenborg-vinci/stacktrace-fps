import { display, type CellFont } from '../config/display';
import { createCellBuffer, type CellBuffer } from './cellBuffer';
import { glyphs } from './glyphs';

export interface Screen {
  readonly buffer: CellBuffer;
  /** Hauteur d'une cellule divisée par sa largeur. */
  readonly cellAspect: number;
  /** Affiche l'image et renvoie le nombre de cellules redessinées. */
  present(): number;
}

const opaqueBlack = 0xff000000;

function getContext(
  canvas: HTMLCanvasElement,
  options: CanvasRenderingContext2DSettings,
): CanvasRenderingContext2D {
  const context = canvas.getContext('2d', options);
  if (context === null) throw new Error('Canvas 2D indisponible');
  return context;
}

/** Choisit le corps qui remplit une cellule et renvoie la hauteur de la ligne de base. */
function selectFont(
  context: CanvasRenderingContext2D,
  { family, pixelGrid, weight }: CellFont,
  cellWidth: number,
  cellHeight: number,
): number {
  if (pixelGrid !== undefined) {
    const scale = cellWidth / pixelGrid.width;
    context.font = `${weight} ${pixelGrid.size * scale}px ${family}`;
    return pixelGrid.baseline * scale;
  }
  context.font = `${weight} 100px ${family}`;
  const fontSize = (cellWidth / context.measureText('M').width) * 100;
  context.font = `${weight} ${fontSize}px ${family}`;
  return Math.round((cellHeight + context.measureText('M').actualBoundingBoxAscent) / 2);
}

function getCellSize({ pixelGrid }: CellFont, wantedWidth: number): { width: number; height: number } {
  if (pixelGrid !== undefined) {
    // Arrondi vers le haut : une police pixel trop petite devient vite illisible.
    const scale = Math.max(1, Math.ceil(wantedWidth / pixelGrid.width - 0.1));
    return { width: pixelGrid.width * scale, height: pixelGrid.height * scale };
  }
  const width = Math.max(display.minCellWidth, Math.floor(wantedWidth));
  return { width, height: Math.round(width * display.cellAspect) };
}

/**
 * Dessine chaque glyphe dans chaque niveau de gris, de rouge et de vert, et renvoie les pixels.
 * Les tuiles se suivent en mémoire : la tuile n commence à `n * largeur * hauteur`.
 * Le niveau 0 est vide : noir pour le décor, transparent pour le calque des textes.
 */
function createGlyphAtlas(
  font: CellFont,
  cellWidth: number,
  cellHeight: number,
  isTransparent: boolean,
): Uint32Array {
  const canvas = document.createElement('canvas');
  canvas.width = cellWidth;
  canvas.height = cellHeight;
  const context = getContext(canvas, { willReadFrequently: true });
  const baseline = selectFont(context, font, cellWidth, cellHeight);

  const tileSize = cellWidth * cellHeight;
  const paletteSize = display.shadeLevels * glyphs.length * tileSize;
  const atlas = new Uint32Array(paletteSize * 3);
  atlas.fill(isTransparent ? 0 : opaqueBlack, 0, glyphs.length * tileSize);
  for (let shade = 1; shade < display.shadeLevels; shade += 1) {
    const level = Math.round(255 * (shade / (display.shadeLevels - 1)));
    [...glyphs].forEach((glyph, index) => {
      context.fillStyle = '#000';
      context.fillRect(0, 0, cellWidth, cellHeight);
      context.fillStyle = `rgb(${level} ${level} ${level})`;
      context.fillText(glyph, 0, baseline);
      const { data } = context.getImageData(0, 0, cellWidth, cellHeight);
      const tile = (shade * glyphs.length + index) * tileSize;
      for (let pixel = 0; pixel < tileSize; pixel += 1) {
        // Le lissage du texte peut teinter les bords : un seul canal suffit pour rester en gris.
        const gray = data[pixel * 4 + 1] ?? 0;
        atlas[tile + pixel] = opaqueBlack | (gray << 16) | (gray << 8) | gray;
        // Palettes rouge puis verte. Octets dans l'ordre alpha, bleu, vert, rouge.
        const faded = Math.round(gray * display.tintFade);
        atlas[paletteSize + tile + pixel] = opaqueBlack | (faded << 16) | (faded << 8) | gray;
        atlas[paletteSize * 2 + tile + pixel] = opaqueBlack | (faded << 16) | (gray << 8) | faded;
      }
    });
  }
  return atlas;
}

export interface ScreenOptions {
  cssWidth: number;
  cssHeight: number;
  /** Nombre de colonnes voulu. Le nombre réel dépend de la taille de l'écran. */
  targetColumns: number;
  font: CellFont;
  isTransparent: boolean;
}

/** Ajuste le canvas à la zone disponible, en pixels réels de l'écran. */
export function createScreen(canvas: HTMLCanvasElement, options: ScreenOptions): Screen {
  const { cssWidth, cssHeight, font, isTransparent, targetColumns } = options;
  // Au-delà d'une certaine taille, l'image est calculée plus petite puis agrandie par le navigateur.
  const deviceRatio = window.devicePixelRatio || 1;
  const largestRatio = Math.sqrt(display.maxPixels / Math.max(1, cssWidth * cssHeight));
  const pixelRatio = Math.min(deviceRatio, largestRatio);
  const width = Math.max(1, Math.floor(cssWidth * pixelRatio));
  const height = Math.max(1, Math.floor(cssHeight * pixelRatio));
  const byWidth = width / targetColumns;
  const byHeight = height / (targetColumns * display.minRowsPerColumn * display.cellAspect);
  const { width: cellWidth, height: cellHeight } = getCellSize(font, Math.min(byWidth, byHeight));
  const columns = Math.max(1, Math.floor(width / cellWidth));
  const rows = Math.max(1, Math.floor(height / cellHeight));

  canvas.width = columns * cellWidth;
  canvas.height = rows * cellHeight;
  canvas.style.width = `${canvas.width / pixelRatio}px`;
  canvas.style.height = `${canvas.height / pixelRatio}px`;
  // Centré sur un pixel entier : un décalage d'un demi-pixel rendrait toute l'image floue.
  canvas.style.marginLeft = `${Math.max(0, Math.floor((width - canvas.width) / 2)) / pixelRatio}px`;
  canvas.style.marginTop = `${Math.max(0, Math.floor((height - canvas.height) / 2)) / pixelRatio}px`;

  const context = getContext(canvas, { alpha: isTransparent });
  const atlas = createGlyphAtlas(font, cellWidth, cellHeight, isTransparent);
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
