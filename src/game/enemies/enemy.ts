import { balance } from '../../config/balance';
import { approach, type Vector } from '../../core/math';
import { moveWithCollisions } from '../../world/collision';
import { hasLineOfSight } from '../../world/raycast';
import type { GameState } from '../simulation';
import { createBossState } from './bossState';
import type { Enemy, EnemyKind } from './types';

export function createEnemy(id: number, kind: EnemyKind, position: Vector, twin: Vector | null): Enemy {
  return {
    id,
    kind,
    position: { ...position },
    previousPosition: { ...position },
    knockback: { x: 0, y: 0 },
    health: balance.enemies[kind].health,
    scale: 1,
    generation: 0,
    isAwake: false,
    age: 0,
    attackCooldown: 0,
    sinceAttack: Infinity,
    sinceHurt: Infinity,
    twin: twin === null ? null : { ...twin },
    teleportTimer: 0,
    boss: kind === 'budget' ? createBossState() : null,
  };
}

/** Rayon du corps. Il est plafonné pour qu'un gros ennemi passe encore les portes. Le boss, lui, reste chez lui. */
export function bodyRadius(enemy: Enemy): number {
  const largest = enemy.boss === null ? balance.enemies.common.maxBodyRadius : Infinity;
  return Math.min(largest, balance.enemies[enemy.kind].radius * enemy.scale);
}

export function enemySize(enemy: Enemy): number {
  return balance.enemies[enemy.kind].size * enemy.scale;
}

export function wakeEnemy(enemy: Enemy, state: GameState): void {
  if (enemy.isAwake) return;
  enemy.isAwake = true;
  state.events.push({ type: 'enemyAwake', kind: enemy.kind, position: { ...enemy.position } });
}

/** Avance vers le joueur : tout droit s'il est visible, sinon par le plus court chemin. */
export function chase(enemy: Enemy, state: GameState, speed: number, sway: number, seconds: number): void {
  const { grid } = state.level;
  const { player } = state;
  const radius = bodyRadius(enemy);
  const playerDistance = Math.hypot(
    player.position.x - enemy.position.x,
    player.position.y - enemy.position.y,
  );
  const isPlayerVisible = hasLineOfSight(grid, enemy.position, player.position);
  const target = isPlayerVisible ? player.position : state.flow.nextStep(enemy.position);
  let moveX = enemy.knockback.x;
  let moveY = enemy.knockback.y;
  const isInContact = isPlayerVisible && playerDistance < radius + balance.player.radius + 0.12;
  if (target !== null && !isInContact) {
    const gapX = target.x - enemy.position.x;
    const gapY = target.y - enemy.position.y;
    const gap = Math.hypot(gapX, gapY) || 1;
    // Le balancement latéral rend la cible plus vivante et un peu plus difficile à toucher.
    const side = isPlayerVisible ? Math.sin(enemy.age * 5 + enemy.id * 2) * sway : 0;
    moveX += (gapX / gap) * speed - (gapY / gap) * side;
    moveY += (gapY / gap) * speed + (gapX / gap) * side;
  }
  enemy.position = moveWithCollisions(grid, enemy.position, moveX * seconds, moveY * seconds, radius);
  const { knockbackDecay } = balance.enemies.common;
  enemy.knockback.x = approach(enemy.knockback.x, 0, knockbackDecay, seconds);
  enemy.knockback.y = approach(enemy.knockback.y, 0, knockbackDecay, seconds);
}
