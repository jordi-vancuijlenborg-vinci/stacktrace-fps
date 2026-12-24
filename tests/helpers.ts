import { balance } from '../src/config/balance';
import type { Controls } from '../src/core/input';
import { stepGame, type GameState } from '../src/game/simulation';
import { parseLevel, type Level } from '../src/world/grid';

export const stepSeconds = 1 / balance.simulation.stepsPerSecond;
export const idle: Controls = {
  forward: 0,
  strafe: 0,
  turn: 0,
  run: false,
  fire: false,
  weaponSlot: null,
  weaponStep: 0,
  mouseDeltaX: 0,
};

/** Construit un niveau à partir d'une petite carte, qui doit contenir un départ. */
export function createTestLevel(...rows: string[]): Level {
  return parseLevel({ name: 'test', rows, signs: {} });
}

export function advanceGame(state: GameState, controls: Partial<Controls>, seconds: number): void {
  const steps = Math.round(seconds / stepSeconds);
  for (let step = 0; step < steps; step += 1) stepGame(state, { ...idle, ...controls }, stepSeconds);
}
