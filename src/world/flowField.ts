import type { Vector } from '../core/math';
import { isSolid, type Grid } from './grid';

export interface FlowField {
  /** Recalcule les distances si la cible a changé de case. */
  retarget(target: Vector): void;
  /** À appeler quand la grille change : le prochain `retarget` recalculera tout. */
  refresh(): void;
  /** Nombre de cases à parcourir jusqu'à la cible, ou Infinity si elle est inaccessible. */
  distanceFrom(position: Vector): number;
  /** Centre de la prochaine case vers la cible. */
  nextStep(position: Vector): Vector | null;
}

const neighbors = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

/** Un seul parcours en largeur depuis le joueur sert à guider tous les ennemis. */
export function createFlowField(grid: Grid): FlowField {
  const distances = new Float32Array(grid.width * grid.height).fill(Infinity);
  let targetIndex = -1;

  const indexOf = (position: Vector): number =>
    Math.floor(position.y) * grid.width + Math.floor(position.x);

  return {
    retarget(target) {
      const index = indexOf(target);
      if (index === targetIndex) return;
      targetIndex = index;
      distances.fill(Infinity);
      distances[index] = 0;
      const queue = [index];
      for (let head = 0; head < queue.length; head += 1) {
        const current = queue[head] ?? 0;
        const x = current % grid.width;
        const y = Math.floor(current / grid.width);
        for (const [stepX, stepY] of neighbors) {
          const next = current + stepY * grid.width + stepX;
          if (isSolid(grid, x + stepX, y + stepY) || distances[next] !== Infinity) continue;
          distances[next] = (distances[current] ?? 0) + 1;
          queue.push(next);
        }
      }
    },
    refresh() {
      targetIndex = -1;
    },
    distanceFrom: (position) => distances[indexOf(position)] ?? Infinity,
    nextStep(position) {
      const x = Math.floor(position.x);
      const y = Math.floor(position.y);
      let best = distances[indexOf(position)] ?? Infinity;
      let step: Vector | null = null;
      for (const [stepX, stepY] of neighbors) {
        if (isSolid(grid, x + stepX, y + stepY)) continue;
        const distance = distances[(y + stepY) * grid.width + x + stepX] ?? Infinity;
        if (distance >= best) continue;
        best = distance;
        step = { x: x + stepX + 0.5, y: y + stepY + 0.5 };
      }
      return step;
    },
  };
}
