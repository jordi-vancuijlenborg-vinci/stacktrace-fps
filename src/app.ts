import { balance } from './config/balance';
import { createFixedStepper } from './core/fixedStep';
import { createInput } from './core/input';
import { createGame, stepGame, type GameState } from './game/simulation';
import { createCamera } from './render/camera';
import { readText } from './render/cellBuffer';
import { drawCrosshair, drawPauseOverlay, drawStartOverlay, drawStats } from './render/overlay';
import { createScreen, type Screen } from './render/screen';
import { createWorldRenderer, type WorldRenderer } from './render/worldRenderer';
import { parseLevel } from './world/grid';
import { microservices } from './world/levels/microservices';

export type Phase = 'start' | 'playing' | 'paused';

export interface Game {
  readonly state: GameState;
  readonly phase: Phase;
  /** Dernière image affichée, en texte brut. */
  readFrame(): string;
  dispose(): void;
}

/** Installe le jeu dans un élément de la page, qu'il remplit entièrement. */
export function mountGame(container: HTMLElement): Game {
  const canvas = document.createElement('canvas');
  container.append(canvas);

  const level = parseLevel(microservices);
  const state = createGame(level);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let phase: Phase = 'start';
  let areStatsVisible = false;
  let screen: Screen;
  let worldRenderer: WorldRenderer;

  const resize = (): void => {
    screen = createScreen(canvas, container.clientWidth, container.clientHeight);
    worldRenderer = createWorldRenderer(level, screen.buffer.columns, screen.cellAspect);
  };
  resize();

  const pause = (): void => {
    if (phase !== 'playing') return;
    phase = 'paused';
    input.releaseAll();
  };
  const input = createInput(canvas, {
    onStart() {
      if (phase !== 'playing') {
        input.releaseAll();
        stepper.reset();
        phase = 'playing';
      }
      input.requestPointerLock();
    },
    onPointerLockLost: pause,
    onBlur: pause,
    onToggleStats() {
      areStatsVisible = !areStatsVisible;
    },
  });

  const { maxStepsPerFrame, stepsPerSecond } = balance.simulation;
  const stepper = createFixedStepper(1 / stepsPerSecond, maxStepsPerFrame, (seconds) => {
    stepGame(state, input.consumeControls(), seconds);
  });

  let previousTime = performance.now();
  let smoothedInterval = 1000 / 60;
  let frameMs = 0;
  let drawnCells = 0;
  let blend = 1;
  let animationFrame = 0;

  const renderFrame = (now: number): void => {
    animationFrame = requestAnimationFrame(renderFrame);
    const interval = now - previousTime;
    previousTime = now;
    smoothedInterval += (interval - smoothedInterval) * 0.05;

    const startedAt = performance.now();
    if (phase === 'playing') blend = stepper.advance(interval / 1000);
    const { buffer } = screen;
    const camera = createCamera(state.player, blend, reducedMotion.matches);
    worldRenderer.render(buffer, camera, state.time);
    if (phase === 'playing') drawCrosshair(buffer);
    if (phase === 'start') drawStartOverlay(buffer, now / 1000);
    if (phase === 'paused') drawPauseOverlay(buffer, now / 1000);
    if (areStatsVisible) drawStats(buffer, 1000 / smoothedInterval, frameMs, drawnCells);
    drawnCells = screen.present();
    frameMs += (performance.now() - startedAt - frameMs) * 0.05;
  };
  animationFrame = requestAnimationFrame(renderFrame);

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);

  return {
    state,
    get phase() {
      return phase;
    },
    readFrame: () => readText(screen.buffer),
    dispose() {
      cancelAnimationFrame(animationFrame);
      resizeObserver.disconnect();
      input.dispose();
      canvas.remove();
    },
  };
}
