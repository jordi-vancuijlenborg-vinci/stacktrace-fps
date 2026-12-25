import type { Killer } from './events';
import type { GameState, GameStats } from './simulation';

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

/** Tout le stage, d'un niveau à l'autre. Les parties ratées n'y laissent que leur nombre. */
export interface Career extends GameStats {
  seconds: number;
  openBugs: number;
  crashes: number;
}

export const newCareer: Readonly<Career> = {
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
  seconds: 0,
  openBugs: 0,
  crashes: 0,
};
export const careerKeys = Object.keys(newCareer) as (keyof Career)[];

/** Ajoute le niveau qui vient de se terminer. */
export function extendCareer(career: Readonly<Career>, state: GameState): Career {
  const level: Career = { ...state.stats, seconds: Math.floor(state.time), openBugs: state.enemies.length, crashes: 0 };
  const total = { ...career };
  for (const key of careerKeys) total[key] += level[key];
  return total;
}

/** Trait de caractère retenu par les ressources humaines. */
export type Profile = 'stubborn' | 'trespasser' | 'historian' | 'sharpshooter' | 'archivist' | 'sprinter' | 'forgettable';

/** Garde le trait le plus marquant. L'ordre compte : les défauts se remarquent d'abord. */
export function profileIntern({ crashes, docs, hits, reverted, seconds, shots, trapsTouched }: Readonly<Career>): Profile {
  if (crashes >= 5) return 'stubborn';
  if (trapsTouched >= 4) return 'trespasser';
  if (reverted >= 12) return 'historian';
  if (shots > 0 && hits / shots >= 0.8) return 'sharpshooter';
  if (docs >= 8) return 'archivist';
  if (seconds < 300) return 'sprinter';
  return 'forgettable';
}
