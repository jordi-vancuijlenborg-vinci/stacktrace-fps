import { parseLevel, type Level } from '../src/world/grid';

/** Construit un niveau à partir d'une petite carte ; le départ par défaut est obligatoire dans la carte. */
export function createTestLevel(...rows: string[]): Level {
  return parseLevel({ name: 'test', rows, signs: {} });
}
