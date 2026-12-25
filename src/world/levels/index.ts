import type { LevelSource } from '../grid';
import { cellar } from './cellar';
import { microservices } from './microservices';
import { monolith } from './monolith';

/** Niveaux, dans l'ordre où on les descend. */
export const levels: readonly LevelSource[] = [microservices, monolith, cellar];
