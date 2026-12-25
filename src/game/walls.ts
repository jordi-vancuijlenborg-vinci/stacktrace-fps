import { balance } from '../config/balance';
import { findWallsWithin } from '../world/collision';
import { damagePlayer } from './damage';
import { findBoss } from './enemies/bossState';
import { wakeEnemy } from './enemies/enemy';
import type { GameState } from './simulation';
import { hasStar } from './star';

const { doors, exit, traps } = balance.walls;

/** Porte déjà franchissable, mais encore en train de se lever à l'écran. */
export interface DoorOpening {
  readonly cell: number;
  age: number;
}

/** Fait réagir les murs spéciaux que le joueur approche : portes, pièges et sortie. */
export function stepWalls(state: GameState, seconds: number): void {
  const { grid } = state.level;
  const { player } = state;
  state.trapCooldown = Math.max(0, state.trapCooldown - seconds);
  state.denialCooldown = Math.max(0, state.denialCooldown - seconds);
  for (const opening of state.openings) opening.age += seconds;
  state.openings = state.openings.filter((opening) => opening.age < doors.openSeconds);

  const longestReach = Math.max(doors.reach, traps.reach, exit.reach);
  for (const wall of findWallsWithin(grid, player.position, balance.player.radius + longestReach)) {
    const gap = wall.distance - balance.player.radius;
    if (wall.kind === 'door' && gap <= doors.reach) approachDoor(state, wall.cell);
    if (wall.kind === 'trap' && gap <= traps.reach) touchTrap(state, wall.nearest);
    if (wall.kind === 'exit' && gap <= exit.reach && state.killer === null) {
      if (findBoss(state) !== null) {
        refuseExit(state);
        continue;
      }
      state.isFinished = true;
      state.events.push({ type: 'levelFinished' });
      return;
    }
  }
}

/** Tant que le budget n'est pas clos, personne ne part. */
function refuseExit(state: GameState): void {
  if (state.denialCooldown > 0) return;
  state.denialCooldown = doors.denialInterval;
  state.events.push({ type: 'exitDenied' });
}

function approachDoor(state: GameState, cell: number): void {
  const { grid } = state.level;
  const lock = grid.locks.get(cell);
  if (lock === undefined) return;
  const position = { x: (cell % grid.width) + 0.5, y: Math.floor(cell / grid.width) + 0.5 };
  if (state.keys.includes(lock)) {
    grid.cells[cell] = 0;
    state.openings.push({ cell, age: 0 });
    state.flow.refresh();
    state.events.push({ type: 'doorOpened', lock, position });
  } else if (state.denialCooldown === 0) {
    state.denialCooldown = doors.denialInterval;
    state.events.push({ type: 'doorDenied', lock, position });
  }
}

/** C'était écrit dessus. */
function touchTrap(state: GameState, contact: { x: number; y: number }): void {
  if (state.trapCooldown > 0 || hasStar(state)) return;
  const { player } = state;
  state.trapCooldown = traps.interval;
  state.stats.trapsTouched += 1;
  state.events.push({ type: 'trapTouched', position: { ...contact } });

  const gapX = player.position.x - contact.x;
  const gapY = player.position.y - contact.y;
  const gap = Math.hypot(gapX, gapY) || 1;
  player.velocity = { x: (gapX / gap) * traps.push, y: (gapY / gap) * traps.push };
  for (const enemy of state.enemies) {
    if (state.flow.distanceFrom(enemy.position) <= traps.noise) wakeEnemy(enemy, state);
  }
  damagePlayer(state, traps.damage, { kind: 'trap', position: contact });
}
