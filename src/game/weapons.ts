import { balance } from '../config/balance';
import type { Controls } from '../core/input';
import type { Vector } from '../core/math';
import type { Grid } from '../world/grid';
import { castRay, createRayHit } from '../world/raycast';
import { damageEnemy } from './damage';
import { bodyRadius, wakeEnemy } from './enemies/enemy';
import type { Enemy } from './enemies/types';
import { startRevert } from './revert';
import type { GameState } from './simulation';
import { hasStar } from './star';

/** Armes, dans l'ordre des touches 1, 2… */
export const weaponKinds = ['consoleLog', 'tryCatch', 'gitRevert'] as const;
export type WeaponKind = (typeof weaponKinds)[number];
/** Armes qui tirent des projectiles. */
export type GunKind = Exclude<WeaponKind, 'gitRevert'>;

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

/** Dégâts d'un projectile, selon la distance parcourue. */
function damageAt(weapon: GunKind, distance: number): number {
  const { damage, farDamageShare, fullDamageWithin, range } = balance.weapons[weapon];
  if (distance <= fullDamageWithin) return damage;
  const progress = Math.min(1, (distance - fullDamageWithin) / (range - fullDamageWithin));
  return damage * (1 - progress * (1 - farDamageShare));
}

export function equipWeapon(state: GameState, weapon: WeaponKind): void {
  if (state.weapon === weapon) return;
  state.weapon = weapon;
  state.isTriggerFree = false;
  state.weaponCooldown = Math.max(state.weaponCooldown, balance.weapons.switchSeconds);
  state.events.push({ type: 'weaponChanged', weapon });
}

function selectWeapon(state: GameState, { weaponSlot, weaponStep }: Controls): void {
  const { weapons } = state;
  if (weaponSlot !== null) {
    const wanted = weaponKinds[weaponSlot];
    if (wanted !== undefined && weapons.includes(wanted)) equipWeapon(state, wanted);
  } else if (weaponStep !== 0) {
    const next = weapons.indexOf(state.weapon) + weaponStep + weapons.length;
    equipWeapon(state, weapons[next % weapons.length] ?? state.weapon);
  }
}

export function stepWeapon(state: GameState, controls: Controls, seconds: number): void {
  state.weaponCooldown = Math.max(0, state.weaponCooldown - seconds);
  selectWeapon(state, controls);
  if (!controls.fire) state.isTriggerFree = true;
  if (state.weaponCooldown > 0) return;
  if (state.weapon === 'gitRevert') {
    // Trop rare pour partir tout seul : il faut relâcher la détente après l'avoir pris en main.
    if (controls.fire && state.isTriggerFree && state.revert === null) startRevert(state);
    return;
  }
  // Avec l'étoile, l'arme tire toute seule et ne dépense rien.
  if (!controls.fire && !hasStar(state)) return;
  if (state.weapon === 'tryCatch' && !hasStar(state)) {
    if (state.ammo === 0) {
      state.events.push({ type: 'ammoEmpty' });
      equipWeapon(state, 'consoleLog');
      return;
    }
    state.ammo -= 1;
  }
  fireGun(state, state.weapon);
}

function fireGun(state: GameState, weapon: GunKind): void {
  const { player } = state;
  const tuning = balance.weapons[weapon];
  const isAutomatic = hasStar(state);
  state.weaponCooldown = tuning.interval / (isAutomatic ? balance.star.fireRate : 1);
  // Personne ne vise pendant une étoile : ces tirs ne comptent pas dans la précision.
  if (!isAutomatic) {
    state.stats.shots += 1;
    if (weapon === 'tryCatch') state.stats.tryCatches += 1;
  }
  state.events.push({ type: 'shotFired', weapon, isAutomatic });

  // Les projectiles qui touchent le même ennemi comptent pour une seule blessure.
  const wounds = new Map<Enemy, number>();
  for (let index = 0; index < tuning.pellets; index += 1) {
    const angle = player.angle + tuning.spread * (((index + 0.5) / tuning.pellets) * 2 - 1);
    const shot = traceShot(state.level.grid, state.enemies, player.position, angle, tuning.range, tuning.aimAssist);
    if (shot.enemy !== null) {
      wounds.set(shot.enemy, (wounds.get(shot.enemy) ?? 0) + damageAt(weapon, shot.distance));
    } else if (shot.distance < tuning.range) {
      state.events.push({ type: 'wallHit', position: shot.position });
    }
  }
  if (wounds.size > 0 && !isAutomatic) state.stats.hits += 1;
  for (const [enemy, damage] of wounds) {
    const push = (tuning.knockback * damage) / (tuning.damage * tuning.pellets);
    damageEnemy(state, enemy, Math.max(1, Math.round(damage)), {
      x: Math.cos(player.angle) * push,
      y: Math.sin(player.angle) * push,
    });
  }

  for (const enemy of state.enemies) {
    if (state.flow.distanceFrom(enemy.position) <= tuning.noise) wakeEnemy(enemy, state);
  }
}
