import { balance } from '../config/balance';
import type { GameState } from './simulation';

const { beatSeconds, seconds: duration } = balance.star;

/** Quelqu'un a mis une étoile au dépôt : pendant un moment, plus rien ne peut atteindre le joueur. */
export function hasStar(state: GameState): boolean {
  return state.starTime > 0;
}

/** Fait passer le temps de l'étoile, et bat la mesure pour la musique. */
export function stepStar(state: GameState, seconds: number): void {
  if (!hasStar(state)) return;
  const beatBefore = Math.floor((duration - state.starTime) / beatSeconds);
  state.starTime = Math.max(0, state.starTime - seconds);
  if (!hasStar(state)) {
    state.events.push({ type: 'starEnded' });
    return;
  }
  const beat = Math.floor((duration - state.starTime) / beatSeconds);
  if (beat !== beatBefore) {
    state.events.push({ type: 'starBeat', beat, isEnding: state.starTime <= balance.star.warningSeconds });
  }
}
