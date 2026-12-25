import { display } from '../config/display';
import { balance } from '../config/balance';
import type { GameState } from '../game/simulation';
import { castRay, createRayHit, type RayHit } from '../world/raycast';
import { wallKinds, type Grid } from '../world/grid';
import type { Projection } from './camera';
import { packCell, type CellBuffer } from './cellBuffer';
import { glyphForLuminance, glyphIndex } from './glyphs';
import { createTextureMap, hashNoise, sampleTexture, type Texture } from './textures';

export interface WorldRenderer {
  /** Distance du mur dans chaque colonne, pour masquer les sprites. */
  readonly depths: Float32Array;
  /** `flash` : éclairage du tir, de 0 à 1. */
  render(buffer: CellBuffer, projection: Projection, state: GameState, flash: number): void;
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

interface Lamps {
  /** Un néon toutes les `spacing` cases. */
  readonly spacing: number;
  readonly isFailing: boolean;
  readonly time: number;
}

/** Un néon sur deux hésite, chacun à son rythme. */
function flicker(tileX: number, tileY: number, time: number): number {
  if (hashNoise(tileX, tileY) < 0.5) return 1;
  return hashNoise(tileX, tileY, Math.floor(time * 7)) > 0.72 ? 0.3 : 0.85;
}

/** Anneau de lumière d'un `git revert` en cours, qui s'éloigne du joueur. */
function ringLight(distance: number, radius: number): number {
  return Math.max(0, 1 - Math.abs(distance - radius) / display.revertRing);
}

/** `source` est la grille de départ : ses portes ont une texture même une fois ouvertes. */
export function createWorldRenderer(source: Grid, columns: number): WorldRenderer {
  const textures = createTextureMap(source);
  const depths = new Float32Array(columns);
  const hit = createRayHit();
  const doorHit = createRayHit();

  const renderFlats = (
    buffer: CellBuffer,
    { camera, horizon, unitRows }: Projection,
    column: number,
    directionX: number,
    directionY: number,
    wallTop: number,
    wallBottom: number,
    boost: number,
    ring: number,
    lamps: Lamps,
  ): void => {
    const { cells, rows } = buffer;
    for (let row = 0; row < rows; row += 1) {
      if (row >= Math.floor(wallTop) && row < Math.ceil(wallBottom)) {
        row = Math.ceil(wallBottom) - 1;
        continue;
      }
      const fromHorizon = row + 0.5 - horizon;
      const distance = (unitRows * 0.5) / Math.max(0.5, Math.abs(fromHorizon));
      const worldX = camera.x + directionX * distance;
      const worldY = camera.y + directionY * distance;
      const light = Math.min(1, lightAt(distance) * boost + ringLight(distance, ring));
      const index = row * buffer.columns + column;
      const tileX = Math.floor(worldX);
      const tileY = Math.floor(worldY);
      if (fromHorizon > 0) {
        const isLight = ((tileX + tileY) & 1) === 0;
        const glyph = isLight ? (distance < 1.6 ? floorGlyphs.near : floorGlyphs.light) : floorGlyphs.dark;
        cells[index] = packCell(glyph, 0.12 + light * 0.4);
      } else {
        const { isFailing, spacing, time } = lamps;
        const isLamp =
          tileX % spacing === 1 && tileY % spacing === 1 && Math.abs(worldY - tileY - 0.5) < 0.22;
        const power = isLamp && isFailing ? flicker(tileX, tileY, time) : 1;
        // Hors des néons, le plafond reste noir : la silhouette des murs s'y découpe nettement.
        cells[index] = isLamp ? packCell(ceilingLampGlyph, (0.25 + light * 0.75) * power) : 0;
      }
    }
  };

  /** Dessine une colonne de mur. `lift` est la part de sa hauteur dont une porte s'est levée. */
  const renderWall = (
    { cells, rows }: CellBuffer,
    { horizon, unitRows }: Projection,
    column: number,
    wall: RayHit,
    time: number,
    boost: number,
    ring: number,
    lift: number,
  ): void => {
    const cellIndex = wall.cellY * source.width + wall.cellX;
    const texture: Texture | undefined = textures[cellIndex];
    if (texture === undefined) return;
    const distance = Math.max(0.05, wall.distance);
    const wallHeight = unitRows / distance;
    const wallTop = horizon - wallHeight / 2;
    const wallBottom = horizon + wallHeight * (0.5 - lift);
    const own = Math.max(lightAt(distance) * sideLight[wall.side], texture.glow) * boost;
    const light = Math.min(1, own + ringLight(distance, ring));
    const firstRow = Math.max(0, Math.floor(wallTop));
    const lastRow = Math.min(rows, Math.ceil(wallBottom));
    for (let row = firstRow; row < lastRow; row += 1) {
      const v = Math.max(0, Math.min(0.999, (row + 0.5 - wallTop) / wallHeight + lift));
      // Part de la cellule vraiment couverte : adoucit le haut et le bas des murs.
      const coverage = Math.min(row + 1, wallBottom) - Math.max(row, wallTop);
      const surface = sampleTexture(texture, wall.offset, v, time, cellIndex) * Math.min(1, coverage);
      const glyph = glyphForLuminance(surface * (0.45 + 0.55 * light));
      cells[row * columns + column] = packCell(glyph, Math.sqrt(surface) * (0.1 + 0.9 * light), texture.tint);
    }
  };

  return {
    depths,
    render(buffer, projection, state, flash) {
      const { camera, cos, horizon, sin, unitRows } = projection;
      const { openings, time } = state;
      const { grid, isCellar } = state.level;
      const lamps = { spacing: isCellar ? 4 : 3, isFailing: isCellar, time };
      const halfWidth = columns / 2 / projection.unitColumns;
      const boost = 1 + flash * 0.7;
      const ring = state.revert?.radius ?? -Infinity;
      // Une porte qui se lève n'arrête plus rien : elle est redessinée par-dessus ce qu'elle découvre.
      const closedGrid = openings.length > 0 ? closeDoors(grid, openings) : null;

      for (let column = 0; column < columns; column += 1) {
        const screenX = ((column + 0.5) / columns) * 2 - 1;
        const directionX = cos - sin * halfWidth * screenX;
        const directionY = sin + cos * halfWidth * screenX;
        castRay(grid, camera.x, camera.y, directionX, directionY, hit);

        const distance = Math.max(0.05, hit.distance);
        depths[column] = distance;
        const wallHeight = unitRows / distance;
        const wallTop = horizon - wallHeight / 2;
        const wallBottom = horizon + wallHeight / 2;
        renderFlats(buffer, projection, column, directionX, directionY, wallTop, wallBottom, boost, ring, lamps);
        renderWall(buffer, projection, column, hit, time, boost, ring, 0);

        if (closedGrid === null) continue;
        castRay(closedGrid, camera.x, camera.y, directionX, directionY, doorHit);
        if (doorHit.distance >= hit.distance) continue;
        const cell = doorHit.cellY * grid.width + doorHit.cellX;
        const opening = openings.find((other) => other.cell === cell);
        const lift = Math.min(1, (opening?.age ?? 0) / balance.walls.doors.openSeconds);
        renderWall(buffer, projection, column, doorHit, time, boost, ring, lift);
        // Ce qui attend derrière n'apparaît qu'une fois la porte à moitié levée.
        if (lift < 0.5) depths[column] = Math.max(0.05, doorHit.distance);
      }
    },
  };
}

function closeDoors(grid: Grid, openings: GameState['openings']): Grid {
  const cells = grid.cells.slice();
  for (const { cell } of openings) cells[cell] = wallKinds.indexOf('door');
  return { ...grid, cells };
}
