import type { Vector } from '../core/math';
import { isSolid, type Grid } from './grid';

export interface RayHit {
  /**
   * Distance en multiples de la longueur de la direction. Avec une direction
   * de plan de caméra, c'est la distance perpendiculaire, sans effet « fish-eye ».
   */
  distance: number;
  cellX: number;
  cellY: number;
  /** Face touchée : `x` pour un mur vu de l'est ou de l'ouest, `y` sinon. */
  side: 'x' | 'y';
  /** Position du point touché sur la face, de 0 à 1, de gauche à droite pour l'observateur. */
  offset: number;
}

export function createRayHit(): RayHit {
  return { distance: 0, cellX: 0, cellY: 0, side: 'x', offset: 0 };
}

/**
 * Parcourt la grille case par case (DDA) jusqu'au premier mur.
 * `hit` est réutilisé d'un appel à l'autre pour ne rien allouer par colonne.
 */
export function castRay(
  grid: Grid,
  originX: number,
  originY: number,
  directionX: number,
  directionY: number,
  hit: RayHit,
): RayHit {
  let cellX = Math.floor(originX);
  let cellY = Math.floor(originY);
  const stepX = directionX < 0 ? -1 : 1;
  const stepY = directionY < 0 ? -1 : 1;
  const deltaX = directionX === 0 ? Infinity : Math.abs(1 / directionX);
  const deltaY = directionY === 0 ? Infinity : Math.abs(1 / directionY);
  let nextX =
    directionX === 0 ? Infinity : (directionX < 0 ? originX - cellX : cellX + 1 - originX) * deltaX;
  let nextY =
    directionY === 0 ? Infinity : (directionY < 0 ? originY - cellY : cellY + 1 - originY) * deltaY;
  let side: 'x' | 'y' = 'x';
  let distance = 0;

  // Hors de la grille tout est solide : la boucle se termine toujours, sauf direction nulle.
  if (deltaX !== Infinity || deltaY !== Infinity) {
    do {
      if (nextX < nextY) {
        distance = nextX;
        nextX += deltaX;
        cellX += stepX;
        side = 'x';
      } else {
        distance = nextY;
        nextY += deltaY;
        cellY += stepY;
        side = 'y';
      }
    } while (!isSolid(grid, cellX, cellY));
  }

  const along = side === 'x' ? originY + directionY * distance : originX + directionX * distance;
  const fraction = along - Math.floor(along);
  const isMirrored = side === 'x' ? directionX < 0 : directionY > 0;
  hit.distance = distance;
  hit.cellX = cellX;
  hit.cellY = cellY;
  hit.side = side;
  hit.offset = isMirrored ? 1 - fraction : fraction;
  return hit;
}

const sightHit = createRayHit();

export function hasLineOfSight(grid: Grid, from: Vector, to: Vector): boolean {
  // La direction n'est pas normalisée : une distance de 1 correspond donc exactement à la cible.
  return castRay(grid, from.x, from.y, to.x - from.x, to.y - from.y, sightHit).distance >= 1;
}
