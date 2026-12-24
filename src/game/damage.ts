import type { Vector } from '../core/math';
import { enemyBehaviors } from './enemies/behaviors';
import { enemySize, wakeEnemy } from './enemies/enemy';
import type { Enemy } from './enemies/types';
import { countTowardDrop } from './pickups';
import type { GameState } from './simulation';

/** Blesse un ennemi. `push` est la vitesse que l'impact lui donne. */
export function damageEnemy(state: GameState, enemy: Enemy, amount: number, push: Vector): void {
  if (enemy.health <= 0) return;
  const { kind } = enemy;
  const position = { ...enemy.position };
  const size = enemySize(enemy);
  enemy.health = Math.max(0, enemy.health - amount);
  enemy.sinceHurt = 0;
  enemy.knockback = { x: enemy.knockback.x + push.x, y: enemy.knockback.y + push.y };
  state.events.push({ type: 'enemyHit', kind, position, size });
  wakeEnemy(enemy, state);

  if (enemy.health === 0) {
    state.enemies = state.enemies.filter((other) => other !== enemy);
    state.stats.kills += 1;
    state.events.push({ type: 'enemyDied', kind, position, size });
    countTowardDrop(state, enemy);
  } else {
    enemyBehaviors[kind].onHurt?.(enemy, state);
  }
}

export function damagePlayer(state: GameState, amount: number, source: Enemy): void {
  const { player } = state;
  if (player.health <= 0) return;
  player.health = Math.max(0, player.health - amount);
  state.stats.damageTaken += amount;
  state.events.push({ type: 'playerHurt', damage: amount, from: { ...source.position } });
  if (player.health === 0) {
    state.killer = source.kind;
    state.events.push({ type: 'playerDied', killer: source.kind });
  }
}
