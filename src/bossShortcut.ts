import type { Game } from './app';
import { balance } from './config/balance';
import type { GameState } from './game/simulation';

/** Développement seulement : place le joueur devant la porte du boss, et l'y ramène à chaque nouvelle partie. */
export function startAtBoss(game: Game): void {
  let placed: GameState | null = null;
  const check = (): void => {
    const { state } = game;
    if (state !== placed) {
      placed = state;
      placeAtBoss(state);
    }
    requestAnimationFrame(check);
  };
  check();
}

/** Équipement d'une partie normale à cet endroit, `git revert` du couloir piégé compris. */
function placeAtBoss(state: GameState): void {
  if (!state.enemies.some(({ boss }) => boss !== null)) return;
  const { player } = state;
  state.enemies = state.enemies.filter(({ boss }) => boss !== null);
  state.keys = ['COMPTA'];
  state.weapons = ['consoleLog', 'tryCatch', 'gitRevert'];
  Object.assign(state, { weapon: 'tryCatch', ammo: 10, reverts: 1 });
  player.health = balance.player.health;
  player.position = { x: 27.5, y: 21.5 };
  player.angle = -Math.PI / 2;
}
