import { mountGame, type Game } from './app';
import { startAtBoss } from './bossShortcut';
import './style.css';

declare global {
  interface Window {
    /** Disponible en développement seulement, pour les tests dans un navigateur. */
    stacktrace?: Game;
  }
}

const container = document.querySelector<HTMLElement>('#game');
if (container === null) throw new Error('Élément #game introuvable');

// En développement, `?niveau=3` commence directement au troisième niveau, et `?boss` devant la porte du boss.
const wanted = new URLSearchParams(import.meta.env.DEV ? location.search : '');
const wantedLevel = wanted.has('boss') ? '3' : wanted.get('niveau');
const game = mountGame(container, wantedLevel === null ? undefined : Number(wantedLevel) - 1);
if (import.meta.env.DEV) {
  window.stacktrace = game;
  if (wanted.has('boss')) startAtBoss(game);
}
