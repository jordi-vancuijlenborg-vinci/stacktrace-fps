import { clamp, type Vector } from '../core/math';
import { isSolid, wallKindAt, type Grid, type WallKind } from './grid';

/** Indique si un cercle chevauche au moins un mur. */
export function overlapsWall(grid: Grid, position: Vector, radius: number): boolean {
  for (let y = Math.floor(position.y - radius); y <= Math.floor(position.y + radius); y += 1) {
    for (let x = Math.floor(position.x - radius); x <= Math.floor(position.x + radius); x += 1) {
      if (!isSolid(grid, x, y)) continue;
      const gapX = position.x - clamp(position.x, x, x + 1);
      const gapY = position.y - clamp(position.y, y, y + 1);
      if (gapX * gapX + gapY * gapY < radius * radius - 1e-9) return true;
    }
  }
  return false;
}

export interface NearbyWall {
  /** Indice de la case dans la grille. */
  cell: number;
  kind: WallKind;
  distance: number;
  /** Point du mur le plus proche de la position donnée. */
  nearest: Vector;
}

/** Murs situés à moins de `reach` d'un point. */
export function findWallsWithin(grid: Grid, position: Vector, reach: number): NearbyWall[] {
  const walls: NearbyWall[] = [];
  for (let y = Math.floor(position.y - reach); y <= Math.floor(position.y + reach); y += 1) {
    for (let x = Math.floor(position.x - reach); x <= Math.floor(position.x + reach); x += 1) {
      if (x < 0 || y < 0 || x >= grid.width || y >= grid.height || !isSolid(grid, x, y)) continue;
      const nearest = { x: clamp(position.x, x, x + 1), y: clamp(position.y, y, y + 1) };
      const distance = Math.hypot(position.x - nearest.x, position.y - nearest.y);
      if (distance <= reach) walls.push({ cell: y * grid.width + x, kind: wallKindAt(grid, x, y), distance, nearest });
    }
  }
  return walls;
}

/**
 * Déplace un cercle et le fait glisser le long des murs, coins compris.
 * Le trajet est découpé en petits pas pour qu'aucune vitesse ne traverse un mur.
 */
export function moveWithCollisions(
  grid: Grid,
  position: Vector,
  deltaX: number,
  deltaY: number,
  radius: number,
): Vector {
  const result = { x: position.x, y: position.y };
  const steps = Math.max(1, Math.ceil(Math.hypot(deltaX, deltaY) / (radius * 0.5)));
  for (let step = 0; step < steps; step += 1) {
    result.x += deltaX / steps;
    result.y += deltaY / steps;
    pushOutOfWalls(grid, result, radius);
  }
  return result;
}

function pushOutOfWalls(grid: Grid, position: Vector, radius: number): void {
  const centerX = Math.floor(position.x);
  const centerY = Math.floor(position.y);

  // Les faces d'abord : un mur plat fait de plusieurs cases ne doit pas accrocher par ses coins.
  if (isSolid(grid, centerX - 1, centerY)) position.x = Math.max(position.x, centerX + radius);
  if (isSolid(grid, centerX + 1, centerY)) position.x = Math.min(position.x, centerX + 1 - radius);
  if (isSolid(grid, centerX, centerY - 1)) position.y = Math.max(position.y, centerY + radius);
  if (isSolid(grid, centerX, centerY + 1)) position.y = Math.min(position.y, centerY + 1 - radius);

  for (const offsetX of [-1, 1]) {
    for (const offsetY of [-1, 1]) {
      if (!isSolid(grid, centerX + offsetX, centerY + offsetY)) continue;
      const cornerX = offsetX < 0 ? centerX : centerX + 1;
      const cornerY = offsetY < 0 ? centerY : centerY + 1;
      const gapX = position.x - cornerX;
      const gapY = position.y - cornerY;
      const distance = Math.hypot(gapX, gapY);
      if (distance >= radius || distance === 0) continue;
      position.x = cornerX + (gapX / distance) * radius;
      position.y = cornerY + (gapY / distance) * radius;
    }
  }
}
