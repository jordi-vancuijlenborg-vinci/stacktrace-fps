import { balance } from './config/balance';
import { display } from './config/display';
import { createFixedStepper } from './core/fixedStep';
import { createInput } from './core/input';
import { loadSettings, nextPrecision, saveSettings } from './core/settings';
import { createGame, stepGame, type GameState } from './game/simulation';
import { createCamera } from './render/camera';
import { dimBuffer, readText } from './render/cellBuffer';
import {
  drawCrosshair,
  drawPauseOverlay,
  drawPrecisionNotice,
  drawStartOverlay,
  drawStats,
} from './render/overlay';
import { createScreen, type Screen } from './render/screen';
import { createWorldRenderer, type WorldRenderer } from './render/worldRenderer';
import { parseLevel } from './world/grid';
import { microservices } from './world/levels/microservices';

export type Phase = 'start' | 'playing' | 'paused';

export interface Game {
  readonly state: GameState;
  readonly phase: Phase;
  /** Dernière image affichée, en texte brut : les textes, puis le décor. */
  readFrame(): string;
  dispose(): void;
}

/** Installe le jeu dans un élément de la page, qu'il remplit entièrement. */
export function mountGame(container: HTMLElement): Game {
  const worldCanvas = document.createElement('canvas');
  const interfaceCanvas = document.createElement('canvas');
  interfaceCanvas.className = 'interface';
  container.append(worldCanvas, interfaceCanvas);

  const level = parseLevel(microservices);
  const state = createGame(level);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let phase: Phase = 'start';
  const settings = loadSettings();
  let areStatsVisible = false;
  let noticeUntil = 0;
  let worldScreen: Screen;
  let interfaceScreen: Screen;
  let worldRenderer: WorldRenderer;

  const resizeWorld = (): void => {
    worldScreen = createScreen(worldCanvas, {
      cssWidth: container.clientWidth,
      cssHeight: container.clientHeight,
      targetColumns: display.precisionColumns[settings.precision],
      isTransparent: false,
    });
    worldRenderer = createWorldRenderer(level, worldScreen.buffer.columns, worldScreen.cellAspect);
  };
  const resize = (): void => {
    resizeWorld();
    interfaceScreen = createScreen(interfaceCanvas, {
      cssWidth: container.clientWidth,
      cssHeight: container.clientHeight,
      targetColumns: display.interfaceColumns,
      isTransparent: true,
    });
  };
  resize();

  const pause = (): void => {
    if (phase !== 'playing') return;
    phase = 'paused';
    input.releaseAll();
  };
  const input = createInput(worldCanvas, {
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
    onChangePrecision() {
      settings.precision = nextPrecision(settings.precision);
      saveSettings(settings);
      resizeWorld();
      noticeUntil = performance.now() + display.noticeMs;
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
    const { buffer } = worldScreen;
    const interfaceBuffer = interfaceScreen.buffer;
    interfaceBuffer.cells.fill(0);
    const camera = createCamera(state.player, blend, reducedMotion.matches);
    worldRenderer.render(buffer, camera, state.time);
    if (phase === 'playing') {
      drawCrosshair(interfaceBuffer);
      if (now < noticeUntil) drawPrecisionNotice(interfaceBuffer, settings.precision);
    } else {
      dimBuffer(buffer, 0.3);
      const drawMenu = phase === 'start' ? drawStartOverlay : drawPauseOverlay;
      drawMenu(interfaceBuffer, settings.precision, now / 1000);
    }
    if (areStatsVisible) drawStats(interfaceBuffer, 1000 / smoothedInterval, frameMs, drawnCells);
    drawnCells = worldScreen.present();
    interfaceScreen.present();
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
    readFrame: () => `${readText(interfaceScreen.buffer)}\n${readText(worldScreen.buffer)}`,
    dispose() {
      cancelAnimationFrame(animationFrame);
      resizeObserver.disconnect();
      input.dispose();
      worldCanvas.remove();
      interfaceCanvas.remove();
    },
  };
}
