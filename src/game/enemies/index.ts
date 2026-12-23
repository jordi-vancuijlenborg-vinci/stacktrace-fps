import { balance } from '../../config/balance';
import { moveWithCollisions } from '../../world/collision';
import { hasLineOfSight } from '../../world/raycast';
import { damagePlayer } from '../damage';
import type { GameState } from '../simulation';
import { enemyBehaviors } from './behaviors';
import { bodyRadius, wakeEnemy } from './enemy';
import type { Enemy } from './types';

const { common } = balance.enemies;

export function stepEnemies(state: GameState, seconds: number): void {
  const { player } = state;
  for (const enemy of [...state.enemies]) {
    enemy.previousPosition = { ...enemy.position };
    enemy.age += seconds;
    enemy.attackCooldown = Math.max(0, enemy.attackCooldown - seconds);
    enemy.sinceAttack += seconds;
    enemy.sinceHurt += seconds;

    const behavior = enemyBehaviors[enemy.kind];
    behavior.live?.(enemy, seconds);
    if (!enemy.isAwake && canSeePlayer(enemy, state, common.sightRange)) wakeEnemy(enemy, state);
    if (!enemy.isAwake) continue;
    behavior.pursue(enemy, state, seconds);

    const tuning = balance.enemies[enemy.kind];
    const reach = bodyRadius(enemy) + balance.player.radius + common.reach;
    if (enemy.attackCooldown === 0 && canSeePlayer(enemy, state, reach)) {
      enemy.attackCooldown = tuning.attackInterval;
      enemy.sinceAttack = 0;
      const bonus = enemy.kind === 'memoryLeak' ? enemy.scale : 1;
      damagePlayer(state, Math.round(tuning.damage * bonus), enemy);
      if (player.health === 0) return;
    }
  }
  separateEnemies(state);
}

function canSeePlayer(enemy: Enemy, state: GameState, range: number): boolean {
  const { position } = state.player;
  const distance = Math.hypot(position.x - enemy.position.x, position.y - enemy.position.y);
  return distance <= range && hasLineOfSight(state.level.grid, enemy.position, position);
}

/** Écarte les ennemis superposés, pour qu'un groupe reste lisible. */
function separateEnemies(state: GameState): void {
  const { enemies, level } = state;
  enemies.forEach((first, index) => {
    for (const second of enemies.slice(index + 1)) {
      const gapX = second.position.x - first.position.x;
      const gapY = second.position.y - first.position.y;
      const distance = Math.hypot(gapX, gapY);
      const wanted = (bodyRadius(first) + bodyRadius(second)) * 0.9;
      if (distance >= wanted) continue;
      const push = (wanted - distance) * 0.15;
      // Deux ennemis exactement au même endroit se séparent dans une direction arbitraire mais stable.
      const directionX = distance > 1e-6 ? gapX / distance : Math.cos(first.id);
      const directionY = distance > 1e-6 ? gapY / distance : Math.sin(first.id);
      for (const [enemy, sign] of [[first, -1], [second, 1]] as const) {
        enemy.position = moveWithCollisions(
          level.grid,
          enemy.position,
          directionX * push * sign,
          directionY * push * sign,
          bodyRadius(enemy),
        );
      }
    }
  });
}
