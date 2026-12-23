import type { Controls } from '../core/input';
import type { Level } from '../world/grid';
import { createPlayer, stepPlayer, type Player } from './player';

export interface GameState {
  readonly level: Level;
  readonly player: Player;
  /** Temps de jeu écoulé, en secondes. */
  time: number;
}

export function createGame(level: Level): GameState {
  return { level, player: createPlayer(level.start), time: 0 };
}

export function stepGame(state: GameState, controls: Controls, seconds: number): void {
  state.time += seconds;
  stepPlayer(state.player, controls, state.level.grid, seconds);
}
