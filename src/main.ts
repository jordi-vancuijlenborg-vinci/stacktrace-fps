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

// En développement, `?niveau=2` commence directement au deuxième niveau.
const wantedLevel = import.meta.env.DEV ? Number(new URLSearchParams(location.search).get('niveau') ?? 1) : 1;
const game = mountGame(container, wantedLevel - 1);
if (import.meta.env.DEV) window.stacktrace = game;
