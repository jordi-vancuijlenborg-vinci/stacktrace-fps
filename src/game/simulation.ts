import type { Controls } from '../core/input';
import { createFlowField, type FlowField } from '../world/flowField';
import type { Level } from '../world/grid';
import { stepEnemies } from './enemies';
import { createEnemy } from './enemies/enemy';
import type { Enemy } from './enemies/types';
import type { GameEvent, Killer } from './events';
import { firstDayLoadout, type Loadout } from './loadout';
import type { Career } from './report';
import { stepPickups, type Pickup } from './pickups';
import { stepProjectiles, type Projectile } from './projectiles';
import { stepRevert, type RevertWave } from './revert';
import { createPlayer, stepPlayer, type Player } from './player';
import { stepStar } from './star';
import { stepWalls, type DoorOpening } from './walls';
import { stepWeapon, type WeaponKind } from './weapons';

export interface GameStats {
  /** Tirs, toutes armes confondues. */
  shots: number;
  tryCatches: number;
  hits: number;
  kills: number;
  damageTaken: number;
  docs: number;
  outdatedDocs: number;
  trapsTouched: number;
  /** Charges de `git revert` utilisées, et bugs annulés ainsi. */
  reverts: number;
  reverted: number;
}

export interface GameState {
  /** Niveau de cette partie : sa grille change quand une porte s'ouvre. */
  readonly level: Level;
  readonly player: Player;
  readonly flow: FlowField;
  readonly stats: GameStats;
  /** Statistiques des niveaux précédents. */
  readonly career: Readonly<Career>;
  enemies: Enemy[];
  nextEnemyId: number;
  projectiles: Projectile[];
  nextProjectileId: number;
  pickups: Pickup[];
  nextPickupId: number;
  /** Avancement vers le prochain soin lâché par un bug, de 0 à 1. */
  dropProgress: number;
  /** Armes possédées, et arme en main. */
  weapons: WeaponKind[];
  weapon: WeaponKind;
  weaponCooldown: number;
  /** Vrai si la détente a été relâchée depuis le dernier changement d'arme. */
  isTriggerFree: boolean;
  /** Munitions du `try/catch`. */
  ammo: number;
  /** Charges de `git revert`, et vague en cours. */
  reverts: number;
  revert: RevertWave | null;
  /** Secondes d'étoile restantes : 0 quand elle n'est pas active. */
  starTime: number;
  /** Noms des portes que le joueur peut ouvrir. */
  keys: string[];
  openings: DoorOpening[];
  trapCooldown: number;
  denialCooldown: number;
  /** Responsable de la mort du joueur, null tant qu'il est en vie. */
  killer: Killer | null;
  /** Vrai une fois la sortie atteinte. */
  isFinished: boolean;
  /** Temps de jeu écoulé, en secondes. */
  time: number;
  /** Événements pas encore lus par le rendu et le son. */
  events: GameEvent[];
}

export function createGame(source: Level, loadout: Loadout = firstDayLoadout): GameState {
  // Chaque partie a sa propre grille : recommencer referme les portes.
  const grid = { ...source.grid, cells: source.grid.cells.slice() };
  const level = { ...source, grid };
  return {
    level,
    player: createPlayer(level.start, loadout),
    flow: createFlowField(grid),
    stats: {
      shots: 0,
      tryCatches: 0,
      hits: 0,
      kills: 0,
      damageTaken: 0,
      docs: 0,
      outdatedDocs: 0,
      trapsTouched: 0,
      reverts: 0,
      reverted: 0,
    },
    career: loadout.career,
    enemies: level.spawns.map(({ kind, position, twin }, id) => createEnemy(id, kind, position, twin)),
    nextEnemyId: level.spawns.length,
    projectiles: [],
    nextProjectileId: 0,
    pickups: level.pickups.map((pickup, id) => ({ ...pickup, id })),
    nextPickupId: level.pickups.length,
    dropProgress: 0,
    weapons: [...loadout.weapons],
    weapon: loadout.weapon,
    weaponCooldown: 0,
    isTriggerFree: true,
    ammo: loadout.ammo,
    reverts: loadout.reverts,
    revert: null,
    starTime: 0,
    keys: [],
    openings: [],
    trapCooldown: 0,
    denialCooldown: 0,
    killer: null,
    isFinished: false,
    time: 0,
    events: [],
  };
}

export function stepGame(state: GameState, controls: Controls, seconds: number): void {
  if (state.killer !== null || state.isFinished) return;
  state.time += seconds;
  stepPlayer(state.player, controls, state.level.grid, seconds);
  state.flow.retarget(state.player.position);
  stepStar(state, seconds);
  stepWalls(state, seconds);
  if (state.killer !== null || state.isFinished) return;
  stepWeapon(state, controls, seconds);
  stepRevert(state, seconds);
  stepEnemies(state, seconds);
  stepProjectiles(state, seconds);
  if (state.killer === null) stepPickups(state);
}

/** Renvoie les événements en attente et vide la liste. */
export function takeEvents(state: GameState): GameEvent[] {
  const { events } = state;
  state.events = [];
  return events;
}
