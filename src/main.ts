import { mountGame, type Game } from './app';
import './style.css';

declare global {
  interface Window {
    /** Disponible en développement seulement, pour les tests dans un navigateur. */
    stacktrace?: Game;
  }
}

const container = document.querySelector<HTMLElement>('#game');
if (container === null) throw new Error('Élément #game introuvable');

const game = mountGame(container);
if (import.meta.env.DEV) window.stacktrace = game;
