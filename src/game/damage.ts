import { balance } from '../config/balance';
import type { Vector } from '../core/math';
import { enemyBehaviors } from './enemies/behaviors';
import { enemySize, wakeEnemy } from './enemies/enemy';
import type { Enemy } from './enemies/types';
import type { Killer } from './events';
import { countTowardDrop } from './pickups';
import type { GameState } from './simulation';
import { hasStar } from './star';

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
    if (enemy.boss !== null) closeSpreadsheet(state, position, size);
  } else {
    enemyBehaviors[kind].onHurt?.(enemy, state);
  }
}

/** Le boss emporte avec lui ses projectiles et ses macros. */
function closeSpreadsheet(state: GameState, position: Vector, size: number): void {
  state.projectiles = [];
  state.events.push({ type: 'bossDied', position, size });
  for (const enemy of [...state.enemies]) {
    if (state.flow.distanceFrom(enemy.position) < Infinity) damageEnemy(state, enemy, Infinity, { x: 0, y: 0 });
  }
}

/** Blesse le joueur. L'armure prend sa part, dans la limite de ce qu'il en reste. */
export function damagePlayer(
  state: GameState,
  amount: number,
  source: { readonly kind: Killer; readonly position: Vector },
): void {
  const { player } = state;
  if (player.health <= 0 || hasStar(state)) return;
  const absorbed = Math.min(player.armor, Math.round(amount * balance.player.armorAbsorption));
  const damage = amount - absorbed;
  player.armor -= absorbed;
  player.health = Math.max(0, player.health - damage);
  state.stats.damageTaken += damage;
  state.events.push({ type: 'playerHurt', damage, from: { ...source.position } });
  if (player.health === 0) {
    state.killer = source.kind;
    state.events.push({ type: 'playerDied', killer: source.kind });
  }
}
