import type { LevelSource } from '../grid';
import { microservices } from './microservices';

/** Niveaux, dans l'ordre où on les descend. */
export const levels: readonly LevelSource[] = [microservices];
