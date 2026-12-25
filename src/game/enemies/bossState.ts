import { balance } from '../../config/balance';
import type { GameState } from '../simulation';
import type { BossState, Enemy } from './types';

export function createBossState(): BossState {
  const { pauseSeconds } = balance.enemies.budget;
  return { phase: 0, pause: pauseSeconds, salvo: 0, cooldown: 0, spiral: 0, spiralAngle: 0, clock: 0 };
}

export function findBoss(state: GameState): Enemy | null {
  return state.enemies.find((enemy) => enemy.boss !== null) ?? null;
}
