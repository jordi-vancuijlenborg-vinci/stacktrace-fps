import { balance } from '../config/balance';
import type { Vector } from '../core/math';
import type { Grid } from '../world/grid';
import { castRay, createRayHit } from '../world/raycast';
import { damageEnemy } from './damage';
import { bodyRadius, wakeEnemy } from './enemies/enemy';
import type { Enemy } from './enemies/types';
import type { GameState } from './simulation';

export interface ShotResult {
  /** Premier ennemi touché, ou null si le tir finit dans un mur ou dans le vide. */
  enemy: Enemy | null;
  distance: number;
  position: Vector;
}

const wallHit = createRayHit();

/** Tir instantané : touche ce qui se trouve en premier sur la ligne de visée. */
export function traceShot(
  grid: Grid,
  enemies: readonly Enemy[],
  origin: Vector,
  angle: number,
  range: number,
  aimAssist: number,
): ShotResult {
  const directionX = Math.cos(angle);
  const directionY = Math.sin(angle);
  castRay(grid, origin.x, origin.y, directionX, directionY, wallHit);
  let distance = Math.min(range, wallHit.distance);
  let target: Enemy | null = null;

  for (const enemy of enemies) {
    const gapX = enemy.position.x - origin.x;
    const gapY = enemy.position.y - origin.y;
    const along = gapX * directionX + gapY * directionY;
    const aside = Math.abs(gapY * directionX - gapX * directionY);
    if (along <= 0 || aside > bodyRadius(enemy) + aimAssist || along >= distance) continue;
    distance = along;
    target = enemy;
  }
  return {
    enemy: target,
    distance,
    position: { x: origin.x + directionX * distance, y: origin.y + directionY * distance },
  };
}

export function stepWeapon(state: GameState, isFiring: boolean, seconds: number): void {
  state.weaponCooldown = Math.max(0, state.weaponCooldown - seconds);
  if (!isFiring || state.weaponCooldown > 0) return;
  const tuning = balance.weapons.consoleLog;
  const { player } = state;
  state.weaponCooldown = tuning.interval;
  state.stats.shots += 1;
  state.events.push({ type: 'shotFired' });

  const shot = traceShot(
    state.level.grid,
    state.enemies,
    player.position,
    player.angle,
    tuning.range,
    tuning.aimAssist,
  );
  if (shot.enemy !== null) {
    state.stats.hits += 1;
    damageEnemy(state, shot.enemy, tuning.damage, {
      x: Math.cos(player.angle) * tuning.knockback,
      y: Math.sin(player.angle) * tuning.knockback,
    });
  } else if (shot.distance < tuning.range) {
    state.events.push({ type: 'wallHit', position: shot.position });
  }

  for (const enemy of state.enemies) {
    if (state.flow.distanceFrom(enemy.position) <= tuning.noise) wakeEnemy(enemy, state);
  }
}
