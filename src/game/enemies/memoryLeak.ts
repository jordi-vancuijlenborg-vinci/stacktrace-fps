import { balance } from '../../config/balance';
import { chase } from './enemy';
import type { EnemyBehavior } from './types';

const tuning = balance.enemies.memoryLeak;

/** Lente, mais grossit et se renforce tant que personne ne la corrige, même endormie. */
export const memoryLeak: EnemyBehavior = {
  live(enemy, seconds) {
    enemy.scale = Math.min(tuning.maxScale, enemy.scale + tuning.scalePerSecond * seconds);
    enemy.health = Math.min(tuning.maxHealth, enemy.health + tuning.healthPerSecond * seconds);
  },
  pursue(enemy, state, seconds) {
    chase(enemy, state, tuning.speed, 0, seconds);
  },
};
