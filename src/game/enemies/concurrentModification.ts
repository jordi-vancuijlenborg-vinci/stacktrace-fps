import { balance } from '../../config/balance';
import type { GameState } from '../simulation';
import { chase, enemySize } from './enemy';
import type { Enemy, EnemyBehavior } from './types';

const tuning = balance.enemies.concurrentModification;

/** Deux fils d'exécution pour un seul objet : il existe à deux endroits et saute de l'un à l'autre. */
function teleport(enemy: Enemy, state: GameState): void {
  if (enemy.twin === null) return;
  const from = enemy.position;
  enemy.position = enemy.twin;
  enemy.previousPosition = { ...enemy.twin };
  enemy.twin = from;
  enemy.teleportTimer = 0;
  state.events.push({
    type: 'enemyTeleported',
    from: { ...from },
    to: { ...enemy.position },
    size: enemySize(enemy),
  });
}

export const concurrentModification: EnemyBehavior = {
  pursue(enemy, state, seconds) {
    enemy.teleportTimer += seconds;
    if (enemy.teleportTimer >= tuning.teleportInterval) teleport(enemy, state);
    chase(enemy, state, tuning.speed, 0.4, seconds);
  },
  onHurt(enemy, state) {
    teleport(enemy, state);
  },
};
