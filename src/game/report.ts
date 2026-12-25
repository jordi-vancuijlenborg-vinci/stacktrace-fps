import type { Killer } from './events';
import type { GameState } from './simulation';

/** Bilan d'une partie, pour les écrans de fin. */
export interface RunSummary {
  killer: Killer | null;
  seconds: number;
  kills: number;
  openBugs: number;
  consoleLogs: number;
  tryCatches: number;
  /** Part des tirs utiles, de 0 à 100. */
  accuracy: number;
  docs: number;
  outdatedDocs: number;
  trapsTouched: number;
  reverts: number;
  reverted: number;
}

export function summarizeRun(state: GameState): RunSummary {
  const { docs, hits, kills, outdatedDocs, reverted, reverts, shots, trapsTouched, tryCatches } = state.stats;
  return {
    killer: state.killer,
    seconds: Math.floor(state.time),
    kills,
    openBugs: state.enemies.length,
    consoleLogs: shots - tryCatches,
    tryCatches,
    accuracy: Math.round((hits / Math.max(1, shots)) * 100),
    docs,
    outdatedDocs,
    trapsTouched,
    reverts,
    reverted,
  };
}
