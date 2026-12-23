import { display } from '../config/display';
import { castRay, createRayHit } from '../world/raycast';
import type { Level } from '../world/grid';
import type { Camera } from './camera';
import { packCell, type CellBuffer } from './cellBuffer';
import { glyphForLuminance, glyphIndex } from './glyphs';
import { createTextureMap, sampleTexture } from './textures';

export interface WorldRenderer {
  /** Distance du mur dans chaque colonne, pour masquer les sprites. */
  readonly depths: Float32Array;
  render(buffer: CellBuffer, camera: Camera, time: number): void;
}

const floorGlyphs = { light: glyphIndex('.'), near: glyphIndex(':'), dark: glyphIndex(' ') };
const ceilingLampGlyph = glyphIndex('=');
/** Les murs orientés nord-sud sont plus sombres, pour que les angles se lisent. */
const sideLight = { x: 1, y: 0.68 };

/** Lumière reçue à une distance donnée, de 0 à 1. */
export function lightAt(distance: number): number {
  const ratio = distance / display.lightFalloff;
  return display.ambientLight + (1 - display.ambientLight) / (1 + ratio * ratio);
}

export function createWorldRenderer(level: Level, columns: number, cellAspect: number): WorldRenderer {
  const { grid } = level;
  const textures = createTextureMap(grid);
  const depths = new Float32Array(columns);
  const hit = createRayHit();

  const renderFlats = (
    buffer: CellBuffer,
    camera: Camera,
    column: number,
    directionX: number,
    directionY: number,
    wallTop: number,
    wallBottom: number,
    horizon: number,
    wallRows: number,
  ): void => {
    const { cells, rows } = buffer;
    for (let row = 0; row < rows; row += 1) {
      if (row >= Math.floor(wallTop) && row < Math.ceil(wallBottom)) {
        row = Math.ceil(wallBottom) - 1;
        continue;
      }
      const fromHorizon = row + 0.5 - horizon;
      const distance = (wallRows * 0.5) / Math.max(0.5, Math.abs(fromHorizon));
      const worldX = camera.x + directionX * distance;
      const worldY = camera.y + directionY * distance;
      const light = lightAt(distance);
      const index = row * buffer.columns + column;
      const tileX = Math.floor(worldX);
      const tileY = Math.floor(worldY);
      if (fromHorizon > 0) {
        const isLight = ((tileX + tileY) & 1) === 0;
        const glyph = isLight ? (distance < 1.6 ? floorGlyphs.near : floorGlyphs.light) : floorGlyphs.dark;
        cells[index] = packCell(glyph, 0.12 + light * 0.4);
      } else {
        const isLamp = tileX % 3 === 1 && tileY % 3 === 1 && Math.abs(worldY - tileY - 0.5) < 0.22;
        // Hors des néons, le plafond reste noir : la silhouette des murs s'y découpe nettement.
        cells[index] = isLamp ? packCell(ceilingLampGlyph, 0.25 + light * 0.75) : 0;
      }
    }
  };

  return {
    depths,
    render(buffer, camera, time) {
      const { cells, rows } = buffer;
      const wallRows = rows * display.wallScale;
      const halfWidth = columns / 2 / (wallRows * cellAspect);
      const cos = Math.cos(camera.angle);
      const sin = Math.sin(camera.angle);
      const horizon = rows / 2 + camera.pitchRows;

      for (let column = 0; column < columns; column += 1) {
        const screenX = ((column + 0.5) / columns) * 2 - 1;
        const directionX = cos - sin * halfWidth * screenX;
        const directionY = sin + cos * halfWidth * screenX;
        castRay(grid, camera.x, camera.y, directionX, directionY, hit);

        const distance = Math.max(0.05, hit.distance);
        depths[column] = distance;
        const wallHeight = wallRows / distance;
        const wallTop = horizon - wallHeight / 2;
        const wallBottom = horizon + wallHeight / 2;
        renderFlats(buffer, camera, column, directionX, directionY, wallTop, wallBottom, horizon, wallRows);

        const cellIndex = hit.cellY * grid.width + hit.cellX;
        const texture = textures[cellIndex];
        if (texture === undefined) continue;
        const light = Math.max(lightAt(distance) * sideLight[hit.side], texture.glow);
        const firstRow = Math.max(0, Math.floor(wallTop));
        const lastRow = Math.min(rows, Math.ceil(wallBottom));
        for (let row = firstRow; row < lastRow; row += 1) {
          const v = Math.max(0, Math.min(0.999, (row + 0.5 - wallTop) / wallHeight));
          // Part de la cellule vraiment couverte : adoucit le haut et le bas des murs.
          const coverage = Math.min(row + 1, wallBottom) - Math.max(row, wallTop);
          const surface = sampleTexture(texture, hit.offset, v, time, cellIndex) * Math.min(1, coverage);
          const glyph = glyphForLuminance(surface * (0.45 + 0.55 * light));
          cells[row * columns + column] = packCell(glyph, Math.sqrt(surface) * (0.1 + 0.9 * light));
        }
      }
    },
  };
}
