import { balance } from '../config/balance';
import type { Vector } from '../core/math';
import { isSolid } from '../world/grid';
import { damagePlayer } from './damage';
import type { GameState } from './simulation';

const tuning = balance.projectiles;

/** Erreurs de tableur, une par façon de tirer. */
export type ProjectileKind = 'ref' | 'div' | 'na';

export interface Projectile {
  readonly id: number;
  readonly kind: ProjectileKind;
  position: Vector;
  previousPosition: Vector;
  readonly velocity: Vector;
}

export function launchProjectile(state: GameState, kind: ProjectileKind, from: Vector, angle: number): void {
  state.projectiles.push({
    id: state.nextProjectileId,
    kind,
    position: { ...from },
    previousPosition: { ...from },
    velocity: { x: Math.cos(angle) * tuning.speed, y: Math.sin(angle) * tuning.speed },
  });
  state.nextProjectileId += 1;
}

/** Fait avancer les projectiles. Ils éclatent contre un mur ou contre le joueur. */
export function stepProjectiles(state: GameState, seconds: number): void {
  const { player } = state;
  state.projectiles = state.projectiles.filter((projectile) => {
    const { position, velocity } = projectile;
    projectile.previousPosition = position;
    projectile.position = { x: position.x + velocity.x * seconds, y: position.y + velocity.y * seconds };
    const { x, y } = projectile.position;
    const isInWall = isSolid(state.level.grid, Math.floor(x), Math.floor(y));
    const gap = Math.hypot(x - player.position.x, y - player.position.y);
    const hasHitPlayer = gap <= tuning.radius + balance.player.radius;
    if (!isInWall && !hasHitPlayer) return true;
    state.events.push({ type: 'projectileBurst', position: { ...position } });
    if (hasHitPlayer) damagePlayer(state, tuning.damage, { kind: 'budget', position });
    return false;
  });
}
