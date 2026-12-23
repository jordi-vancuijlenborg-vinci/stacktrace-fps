import { balance } from '../../config/balance';
import { clamp, lerp } from '../../core/math';
import { hasLineOfSight } from '../../world/raycast';
import { chase } from './enemy';
import type { EnemyBehavior } from './types';

const tuning = balance.enemies.nullPointer;

/** Fonce dès qu'elle voit le joueur. */
export const nullPointer: EnemyBehavior = {
  pursue(enemy, state, seconds) {
    const isCharging = hasLineOfSight(state.level.grid, enemy.position, state.player.position);
    chase(enemy, state, isCharging ? tuning.chargeSpeed : tuning.speed, 1.1, seconds);
  },
};

/** Presque invisible de loin : une référence nulle ne se voit que quand on la touche. */
export function nullPointerVisibility(distance: number): number {
  const range = tuning.hiddenBeyond - tuning.visibleWithin;
  return lerp(1, tuning.minVisibility, clamp((distance - tuning.visibleWithin) / range, 0, 1));
}
