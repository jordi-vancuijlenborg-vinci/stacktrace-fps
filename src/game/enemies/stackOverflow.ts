import { balance } from '../../config/balance';
import { chase, createEnemy } from './enemy';
import type { EnemyBehavior } from './types';

const tuning = balance.enemies.stackOverflow;

/** S'appelle elle-même : chaque blessure la divise en deux, jusqu'à une taille limite. */
export const stackOverflow: EnemyBehavior = {
  pursue(enemy, state, seconds) {
    chase(enemy, state, tuning.speed * (1 + enemy.generation * tuning.childSpeedBonus), 0.5, seconds);
  },
  onHurt(enemy, state) {
    if (enemy.generation >= tuning.maxGeneration) return;
    const twin = createEnemy(state.nextEnemyId, enemy.kind, enemy.position, null);
    state.nextEnemyId += 1;
    enemy.generation += 1;
    enemy.scale *= tuning.childScale;
    enemy.health = Math.ceil(enemy.health / 2);
    twin.generation = enemy.generation;
    twin.scale = enemy.scale;
    twin.health = enemy.health;
    twin.isAwake = true;
    twin.sinceHurt = 0;

    // Les deux moitiés s'écartent de chaque côté de la ligne de tir.
    const { angle } = state.player;
    const sideX = -Math.sin(angle) * 3.4;
    const sideY = Math.cos(angle) * 3.4;
    twin.knockback = { x: enemy.knockback.x + sideX, y: enemy.knockback.y + sideY };
    enemy.knockback = { x: enemy.knockback.x - sideX, y: enemy.knockback.y - sideY };
    state.enemies.push(twin);
    state.events.push({ type: 'enemySplit', position: { ...enemy.position } });
  },
};
