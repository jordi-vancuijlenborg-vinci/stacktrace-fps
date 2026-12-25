import { balance } from './config/balance';
import { display } from './config/display';
import { createSound } from './audio/sound';
import { createFixedStepper } from './core/fixedStep';
import { createInput } from './core/input';
import { audibleVolume, loadSettings, nextPrecision, saveSettings } from './core/settings';
import { watchTouchOnly } from './core/touchOnly';
import { firstDayLoadout, packLoadout, recordCrash, type Loadout } from './game/loadout';
import { loadProgress, saveProgress } from './game/progress';
import { extendCareer } from './game/report';
import { createGame, stepGame, takeEvents, type GameState } from './game/simulation';
import { createCamera, createProjection } from './render/camera';
import { dimBuffer, drawTintedBorder, readText, tints } from './render/cellBuffer';
import {
  createEffects,
  drawLabels,
  drawStarBorder,
  handleEvent,
  shakeCamera,
  stepEffects,
  type Effects,
} from './render/effects';
import {
  drawConfirmOverlay,
  drawCrosshair,
  drawDeathOverlay,
  drawEvaluationOverlay,
  drawFinishOverlay,
  drawHud,
  drawNotice,
  drawPauseOverlay,
  drawStartOverlay,
  drawStats,
  drawTouchOnlyOverlay,
  getPrecisionNotice,
} from './render/overlay';
import { renderScene } from './render/sceneRenderer';
import { createScreen, type Screen } from './render/screen';
import { createWorldRenderer, type WorldRenderer } from './render/worldRenderer';
import { text } from './text/fr';
import { createSoundControl } from './ui/soundControl';
import { parseLevel, type Level } from './world/grid';
import { levels as levelSources } from './world/levels';

export type Phase = 'start' | 'playing' | 'paused' | 'confirming' | 'dead' | 'finished';

export interface Game {
  readonly state: GameState;
  readonly phase: Phase;
  /** Niveau en cours, à partir de 0. */
  readonly levelIndex: number;
  /** Dernière image affichée, en texte brut : les textes, puis le décor. */
  readFrame(): string;
  dispose(): void;
}

/**
 * Installe le jeu dans un élément de la page, qu'il remplit entièrement.
 * Sans `firstLevel`, la partie reprend au dernier niveau débloqué.
 */
export function mountGame(container: HTMLElement, firstLevel?: number): Game {
  const worldCanvas = document.createElement('canvas');
  const interfaceCanvas = document.createElement('canvas');
  interfaceCanvas.className = 'interface';
  container.append(worldCanvas, interfaceCanvas);

  const levels = levelSources.map(parseLevel);
  const settings = loadSettings();
  const sound = createSound(audibleVolume(settings));
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const getLevel = (index: number): Level => {
    const found = levels[index];
    if (found === undefined) throw new Error(`Niveau ${index + 1} introuvable`);
    return found;
  };
  const progress = loadProgress(levels.length);
  let levelIndex = firstLevel !== undefined && levels[firstLevel] !== undefined ? firstLevel : progress.length - 1;
  let level = getLevel(levelIndex);
  /** Équipement au début du niveau : mourir ramène à ce point, pas au premier jour. */
  let loadout = progress[levelIndex] ?? firstDayLoadout;
  let state = createGame(level, loadout);
  let effects: Effects = createEffects();
  let phase: Phase = 'start';
  let phaseStartedAt = performance.now();
  let areStatsVisible = false;
  let notice = { content: '', until: 0 };
  let worldScreen: Screen;
  let interfaceScreen: Screen;
  let worldRenderer: WorldRenderer;

  const resetWorldRenderer = (): void => {
    worldRenderer = createWorldRenderer(level.grid, worldScreen.buffer.columns);
  };
  const resizeWorld = (): void => {
    worldScreen = createScreen(worldCanvas, {
      cssWidth: container.clientWidth,
      cssHeight: container.clientHeight,
      targetColumns: display.precisionColumns[settings.precision],
      font: display.worldFont,
      isTransparent: false,
    });
    resetWorldRenderer();
  };
  const touchOnly = watchTouchOnly(() => {
    resizeInterface();
    refreshSoundControl();
  });
  /** Sans souris ni clavier, l'accueil demande un ordinateur, et toucher l'écran ne lance rien. */
  const needsComputer = (): boolean => phase === 'start' && touchOnly.isActive;
  const resizeInterface = (): void => {
    const { clientHeight, clientWidth } = container;
    const { landscape, portrait } = display.touchColumns;
    const touchColumns = clientWidth > clientHeight ? landscape : portrait;
    interfaceScreen = createScreen(interfaceCanvas, {
      cssWidth: clientWidth,
      cssHeight: clientHeight,
      targetColumns: needsComputer() ? touchColumns : display.interfaceColumns,
      font: display.interfaceFont,
      isTransparent: true,
    });
  };
  const resize = (): void => {
    resizeWorld();
    resizeInterface();
  };
  resize();
  // Les glyphes sont dessinés d'avance : il faut les refaire quand la police est arrivée.
  let isDisposed = false;
  void document.fonts.load('18px Monocraft').then(() => {
    if (!isDisposed) resizeInterface();
  }, () => undefined);

  /** Pendant la partie, la souris est capturée : le réglage ne serait pas cliquable. */
  const refreshSoundControl = (): void => {
    soundControl.setHidden(phase === 'playing' || phase === 'confirming' || needsComputer());
  };
  const setPhase = (next: Phase): void => {
    const neededComputer = needsComputer();
    phase = next;
    phaseStartedAt = performance.now();
    if (neededComputer) resizeInterface();
    refreshSoundControl();
    input.releaseAll();
    stepper.reset();
  };
  const announceLevel = (): void => {
    showNotice(text.level.announce(levelIndex + 1, level.name), display.levelNoticeMs);
  };
  const startLevel = (): void => {
    state = createGame(level, loadout);
    effects = createEffects();
    setPhase('playing');
    announceLevel();
  };
  /** Reprend au début du niveau en cours. L'échec reste au dossier. */
  const restart = (): void => {
    loadout = recordCrash(loadout);
    if (levelIndex < progress.length) {
      progress[levelIndex] = loadout;
      saveProgress(progress);
    }
    startLevel();
  };
  const loadLevel = (index: number, startLoadout: Loadout): void => {
    levelIndex = index;
    level = getLevel(index);
    loadout = startLoadout;
    state = createGame(level, loadout);
    resetWorldRenderer();
  };
  /** Le niveau fini est acquis dès l'écran de bilan, même si la page est fermée à ce moment-là. */
  const unlockNextLevel = (): void => {
    const next = levelIndex + 1;
    // Un niveau atteint sans les précédents, pendant le développement, n'est pas enregistré.
    if (next >= levels.length || next > progress.length) return;
    progress[next] = packLoadout(state);
    saveProgress(progress);
  };
  const goToNextLevel = (): void => {
    if (levelIndex === levels.length - 1) loadLevel(0, firstDayLoadout);
    else loadLevel(levelIndex + 1, packLoadout(state));
    startLevel();
  };
  const pause = (): void => {
    if (phase === 'playing' || phase === 'confirming') setPhase('paused');
  };
  const showNotice = (content: string, milliseconds: number = display.noticeMs): void => {
    notice = { content, until: performance.now() + milliseconds };
  };
  const toggleSound = (): void => {
    settings.isMuted = !settings.isMuted;
    saveSettings(settings);
    sound.setVolume(audibleVolume(settings));
    soundControl.refresh();
    showNotice(text.sound.describe(audibleVolume(settings)));
  };
  const soundControl = createSoundControl(container, settings, {
    onToggle: toggleSound,
    onChange() {
      sound.unlock();
      sound.setVolume(audibleVolume(settings));
    },
    onCommit() {
      saveSettings(settings);
      sound.playPreview();
    },
  });
  refreshSoundControl();

  const input = createInput(worldCanvas, {
    onStart(source) {
      // Une tablette peut avoir un vrai clavier : la touche Entrée, elle, lance toujours la partie.
      if (source === 'click' && needsComputer()) return;
      const isOver = phase === 'dead' || phase === 'finished';
      // Évite de relancer par accident quand la partie se termine en plein tir.
      if (isOver && performance.now() - phaseStartedAt < display.deathDelayMs) return;
      if (phase === 'finished') goToNextLevel();
      else if (phase === 'dead') restart();
      else if (phase !== 'playing') {
        const isFirstStart = phase === 'start';
        setPhase('playing');
        if (isFirstStart) announceLevel();
      }
      sound.unlock();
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
      showNotice(getPrecisionNotice(settings.precision));
    },
    onToggleSound: toggleSound,
    onDigit(index) {
      const unlocked = progress[index];
      if (phase === 'start' && index !== levelIndex && unlocked !== undefined) loadLevel(index, unlocked);
    },
    onRestart() {
      if (phase === 'playing' || phase === 'paused') setPhase('confirming');
      // Le délai évite qu'un double appui involontaire suffise à tout perdre.
      else if (phase === 'confirming' && performance.now() - phaseStartedAt > display.confirmDelayMs) restart();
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

  const advance = (seconds: number): void => {
    if (phase === 'playing') blend = stepper.advance(seconds);
    for (const event of takeEvents(state)) {
      handleEvent(effects, event, state.player.position);
      sound.play(event, state.player);
    }
    if (phase === 'playing' || phase === 'dead' || phase === 'finished') stepEffects(effects, Math.min(seconds, 0.1));
    if (phase === 'playing' && state.killer !== null) setPhase('dead');
    if (phase === 'playing' && state.isFinished) {
      setPhase('finished');
      unlockNextLevel();
    }
  };

  const renderFrame = (now: number): void => {
    animationFrame = requestAnimationFrame(renderFrame);
    const interval = now - previousTime;
    previousTime = now;
    smoothedInterval += (interval - smoothedInterval) * 0.05;
    const startedAt = performance.now();
    advance(interval / 1000);

    const { buffer, cellAspect } = worldScreen;
    const interfaceBuffer = interfaceScreen.buffer;
    interfaceBuffer.cells.fill(0);
    const isStill = reducedMotion.matches;
    const steady = createCamera(state.player, blend, isStill);
    const camera = isStill ? steady : shakeCamera(steady, effects, now / 1000);
    renderScene(buffer, cellAspect, worldRenderer, state, effects, camera, blend);
    drawStarBorder(buffer, state.starTime, isStill);
    drawTintedBorder(buffer, effects.heal * 0.7, tints.green);
    drawTintedBorder(buffer, effects.hurt, tints.red);

    if (phase === 'playing') {
      const { columns, rows } = interfaceBuffer;
      drawLabels(
        interfaceBuffer,
        createProjection(camera, columns, rows, interfaceScreen.cellAspect),
        effects,
      );
      drawCrosshair(interfaceBuffer);
      drawHud(interfaceBuffer, state, effects);
    } else {
      dimBuffer(buffer, 0.3);
      if (needsComputer()) drawTouchOnlyOverlay(interfaceBuffer);
      else if (phase === 'start') {
        const choice = { count: progress.length, index: levelIndex, name: level.name };
        drawStartOverlay(interfaceBuffer, settings.precision, choice, now / 1000);
      }
      if (phase === 'paused') drawPauseOverlay(interfaceBuffer, settings.precision, now / 1000);
      if (phase === 'confirming') drawConfirmOverlay(interfaceBuffer, levelIndex, now / 1000);
      if (phase === 'dead') drawDeathOverlay(interfaceBuffer, state, now / 1000);
      if (phase === 'finished' && levelIndex < levels.length - 1) {
        drawFinishOverlay(interfaceBuffer, state, levelIndex, now / 1000);
      } else if (phase === 'finished') {
        drawEvaluationOverlay(interfaceBuffer, extendCareer(state.career, state), now / 1000);
      }
    }
    if (phase === 'playing' && now < notice.until) drawNotice(interfaceBuffer, notice.content);
    if (areStatsVisible) drawStats(interfaceBuffer, 1000 / smoothedInterval, frameMs, drawnCells);
    drawnCells = worldScreen.present();
    interfaceScreen.present();
    frameMs += (performance.now() - startedAt - frameMs) * 0.05;
  };
  animationFrame = requestAnimationFrame(renderFrame);

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);

  return {
    get state() {
      return state;
    },
    get phase() {
      return phase;
    },
    get levelIndex() {
      return levelIndex;
    },
    readFrame: () => `${readText(interfaceScreen.buffer)}\n${readText(worldScreen.buffer)}`,
    dispose() {
      isDisposed = true;
      cancelAnimationFrame(animationFrame);
      resizeObserver.disconnect();
      input.dispose();
      touchOnly.dispose();
      sound.dispose();
      worldCanvas.remove();
      interfaceCanvas.remove();
      soundControl.dispose();
    },
  };
}
