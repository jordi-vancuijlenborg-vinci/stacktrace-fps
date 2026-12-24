import type { Controls } from '../core/input';
import { createFlowField, type FlowField } from '../world/flowField';
import type { Level } from '../world/grid';
import { stepEnemies } from './enemies';
import { createEnemy } from './enemies/enemy';
import type { Enemy, EnemyKind } from './enemies/types';
import type { GameEvent } from './events';
import { stepPickups, type Pickup } from './pickups';
import { createPlayer, stepPlayer, type Player } from './player';
import { stepWeapon } from './weapons';

export interface GameStats {
  shots: number;
  hits: number;
  kills: number;
  damageTaken: number;
}

export interface GameState {
  readonly level: Level;
  readonly player: Player;
  readonly flow: FlowField;
  readonly stats: GameStats;
  enemies: Enemy[];
  nextEnemyId: number;
  pickups: Pickup[];
  nextPickupId: number;
  /** Avancement vers le prochain soin lâché par un bug, de 0 à 1. */
  dropProgress: number;
  weaponCooldown: number;
  /** Responsable de la mort du joueur, null tant qu'il est en vie. */
  killer: EnemyKind | null;
  /** Temps de jeu écoulé, en secondes. */
  time: number;
  /** Événements pas encore lus par le rendu et le son. */
  events: GameEvent[];
}

export function createGame(level: Level): GameState {
  return {
    level,
    player: createPlayer(level.start),
    flow: createFlowField(level.grid),
    stats: { shots: 0, hits: 0, kills: 0, damageTaken: 0 },
    enemies: level.spawns.map(({ kind, position, twin }, id) => createEnemy(id, kind, position, twin)),
    nextEnemyId: level.spawns.length,
    pickups: level.pickups.map((pickup, id) => ({ ...pickup, id })),
    nextPickupId: level.pickups.length,
    dropProgress: 0,
    weaponCooldown: 0,
    killer: null,
    time: 0,
    events: [],
  };
}

export function stepGame(state: GameState, controls: Controls, seconds: number): void {
  if (state.killer !== null) return;
  state.time += seconds;
  stepPlayer(state.player, controls, state.level.grid, seconds);
  state.flow.retarget(state.player.position);
  stepWeapon(state, controls.fire, seconds);
  stepEnemies(state, seconds);
  if (state.killer === null) stepPickups(state);
}

/** Renvoie les événements en attente et vide la liste. */
export function takeEvents(state: GameState): GameEvent[] {
  const { events } = state;
  state.events = [];
  return events;
}
