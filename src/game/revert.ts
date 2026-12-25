import { balance } from '../config/balance';
import type { Vector } from '../core/math';
import { isSolid, type Grid } from '../world/grid';
import { damageEnemy } from './damage';
import type { GameState } from './simulation';
import { equipWeapon } from './weapons';

const tuning = balance.weapons.gitRevert;

/** Vague qui part du joueur et annule les bugs sur son passage. */
export interface RevertWave {
  readonly origin: Vector;
  /** Cases de la pièce : la vague ne passe pas les portes. */
  readonly room: ReadonlySet<number>;
  /** Distance à laquelle la vague s'arrête. */
  readonly reach: number;
  radius: number;
  /** Le boss survit à la vague : elle ne doit le toucher qu'une fois. */
  hasHitBoss: boolean;
}

/** Cases qu'on atteint sans passer de porte. Une porte ouverte délimite encore la pièce. */
export function findRoom(grid: Grid, position: Vector): Set<number> {
  const room = new Set<number>();
  const pending = [Math.floor(position.y) * grid.width + Math.floor(position.x)];
  for (let cell = pending.pop(); cell !== undefined; cell = pending.pop()) {
    if (room.has(cell) || isSolid(grid, cell % grid.width, Math.floor(cell / grid.width))) continue;
    room.add(cell);
    // Depuis le seuil d'une porte, les deux côtés comptent.
    if (grid.locks.has(cell) && room.size > 1) continue;
    pending.push(cell + 1, cell - 1, cell + grid.width, cell - grid.width);
  }
  return room;
}

/** Lance la vague. Sans bug dans la pièce, il n'y a rien à annuler : la charge est gardée. */
export function startRevert(state: GameState): void {
  const { grid } = state.level;
  const origin = { ...state.player.position };
  const room = findRoom(grid, origin);
  const targets = state.enemies.filter(({ position }) => room.has(cellOf(grid, position)));
  if (targets.length === 0) {
    state.weaponCooldown = tuning.refusalSeconds;
    state.events.push({ type: 'revertRefused' });
    return;
  }
  const reach = Math.max(
    ...[...room].map((cell) =>
      Math.hypot((cell % grid.width) + 0.5 - origin.x, Math.floor(cell / grid.width) + 0.5 - origin.y),
    ),
  );
  state.reverts -= 1;
  state.revert = { origin, room, reach: reach + 1, radius: 0, hasHitBoss: false };
  state.stats.reverts += 1;
  state.events.push({ type: 'revertStarted', count: targets.filter(({ boss }) => boss === null).length });
}

export function stepRevert(state: GameState, seconds: number): void {
  const { revert } = state;
  if (revert === null) return;
  const { grid } = state.level;
  revert.radius += tuning.waveSpeed * seconds;
  const isReached = (position: Vector): boolean =>
    Math.hypot(position.x - revert.origin.x, position.y - revert.origin.y) <= revert.radius &&
    revert.room.has(cellOf(grid, position));
  state.projectiles = state.projectiles.filter(({ position }) => !isReached(position));
  for (const enemy of [...state.enemies]) {
    if (!isReached(enemy.position)) continue;
    if (enemy.boss !== null) {
      if (revert.hasHitBoss) continue;
      revert.hasHitBoss = true;
      const { health, revertShare } = balance.enemies.budget;
      state.events.push({ type: 'revertResisted', position: { ...enemy.position } });
      damageEnemy(state, enemy, health * revertShare, { x: 0, y: 0 });
      continue;
    }
    damageEnemy(state, enemy, Infinity, { x: 0, y: 0 });
    state.stats.reverted += 1;
  }
  if (revert.radius < revert.reach) return;
  state.revert = null;
  if (state.reverts > 0) return;
  // Une fois la dernière charge utilisée, l'arme n'existe plus.
  state.weapons = state.weapons.filter((weapon) => weapon !== 'gitRevert');
  if (state.weapon === 'gitRevert') equipWeapon(state, state.ammo > 0 ? 'tryCatch' : 'consoleLog');
}

function cellOf(grid: Grid, { x, y }: Vector): number {
  return Math.floor(y) * grid.width + Math.floor(x);
}
