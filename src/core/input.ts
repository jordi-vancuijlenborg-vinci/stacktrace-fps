/** Commandes lues par la simulation à chaque pas. */
export interface Controls {
  /** De -1 (recule) à 1 (avance). */
  forward: number;
  /** De -1 (gauche) à 1 (droite). */
  strafe: number;
  /** Rotation au clavier, de -1 (gauche) à 1 (droite). */
  turn: number;
  run: boolean;
  fire: boolean;
  /** Arme demandée au clavier, à partir de 0, ou null. */
  weaponSlot: number | null;
  /** Arme suivante (1) ou précédente (-1), à la molette. */
  weaponStep: number;
  /** Pixels parcourus par la souris depuis le pas précédent. */
  mouseDeltaX: number;
}

export interface InputHandlers {
  onStart(source: 'key' | 'click'): void;
  onPointerLockLost(): void;
  onBlur(): void;
  onToggleStats(): void;
  onChangePrecision(): void;
  onToggleSound(): void;
  /** Touche 1, 2, 3… en comptant à partir de 0. */
  onDigit(index: number): void;
  onRestart(): void;
}

export interface Input {
  /** Lit les commandes et remet à zéro le mouvement de souris. */
  consumeControls(): Controls;
  requestPointerLock(): void;
  releaseAll(): void;
  dispose(): void;
}

// `KeyboardEvent.code` désigne la position physique : KeyW est Z sur un clavier AZERTY.
const forwardKeys = ['KeyW', 'ArrowUp'];
const backwardKeys = ['KeyS', 'ArrowDown'];
const strafeLeftKeys = ['KeyA'];
const strafeRightKeys = ['KeyD'];
const turnLeftKeys = ['ArrowLeft'];
const turnRightKeys = ['ArrowRight'];
const runKeys = ['ShiftLeft', 'ShiftRight'];
const startKeys = ['Enter', 'NumpadEnter'];
const statsKey = 'F2';
const precisionKey = 'KeyP';
const restartKey = 'KeyR';
const fireKey = 'Space';
const weaponKeys = ['Digit1', 'Digit2', 'Digit3'];

const gameKeys = new Set([
  ...forwardKeys,
  ...backwardKeys,
  ...strafeLeftKeys,
  ...strafeRightKeys,
  ...turnLeftKeys,
  ...turnRightKeys,
  ...startKeys,
  statsKey,
  precisionKey,
  restartKey,
  fireKey,
  ...weaponKeys,
]);

/** Certains navigateurs envoient parfois un saut de souris aberrant juste après le verrouillage. */
const maxMouseJump = 400;
/** Un seul geste de molette envoie souvent plusieurs événements : on n'en garde qu'un. */
const wheelPauseMs = 160;

export function createInput(target: HTMLElement, handlers: InputHandlers): Input {
  const held = new Set<string>();
  const listeners = new AbortController();
  const { signal } = listeners;
  let mouseDeltaX = 0;
  let isMouseFiring = false;
  /** Retient un appui plus court qu'un pas de simulation. */
  let hasFireRequest = false;
  let weaponSlot: number | null = null;
  let weaponStep = 0;
  let lastWheelAt = -Infinity;

  const isHeld = (codes: readonly string[]): number => (codes.some((code) => held.has(code)) ? 1 : 0);
  const isLocked = (): boolean => document.pointerLockElement === target;

  const releaseAll = (): void => {
    held.clear();
    mouseDeltaX = 0;
    isMouseFiring = false;
    hasFireRequest = false;
    weaponSlot = null;
    weaponStep = 0;
  };

  const requestPointerLock = (): void => {
    if (isLocked() || typeof target.requestPointerLock !== 'function') return;
    // Refus possible, par exemple juste après Échap : le jeu reste jouable au clavier.
    const request = target.requestPointerLock() as Promise<void> | undefined;
    request?.catch(() => undefined);
  };

  window.addEventListener(
    'keydown',
    (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      // Un bouton ou un curseur sélectionné garde ses propres touches.
      if (event.target instanceof HTMLButtonElement) return;
      if (event.target instanceof HTMLInputElement && event.code.startsWith('Arrow')) return;
      if (gameKeys.has(event.code)) event.preventDefault();
      if (event.repeat) return;
      held.add(event.code);
      if (event.code === fireKey) hasFireRequest = true;
      if (weaponKeys.includes(event.code)) {
        weaponSlot = weaponKeys.indexOf(event.code);
        handlers.onDigit(weaponSlot);
      }
      if (startKeys.includes(event.code)) handlers.onStart('key');
      if (event.code === statsKey) handlers.onToggleStats();
      if (event.code === precisionKey) handlers.onChangePrecision();
      if (event.code === restartKey) handlers.onRestart();
      // La touche M n'est pas au même endroit en AZERTY et en QWERTY : ici, c'est la lettre qui compte.
      if (event.key.toLowerCase() === 'm') handlers.onToggleSound();
    },
    { signal },
  );
  window.addEventListener('keyup', (event) => held.delete(event.code), { signal });
  window.addEventListener(
    'blur',
    () => {
      releaseAll();
      handlers.onBlur();
    },
    { signal },
  );
  target.addEventListener('click', () => handlers.onStart('click'), { signal });
  document.addEventListener(
    'mousedown',
    (event) => {
      if (event.button !== 0 || !isLocked()) return;
      isMouseFiring = true;
      hasFireRequest = true;
    },
    { signal },
  );
  document.addEventListener(
    'mouseup',
    (event) => {
      if (event.button === 0) isMouseFiring = false;
    },
    { signal },
  );
  document.addEventListener(
    'mousemove',
    (event) => {
      if (isLocked() && Math.abs(event.movementX) < maxMouseJump) mouseDeltaX += event.movementX;
    },
    { signal },
  );
  target.addEventListener(
    'wheel',
    (event) => {
      if (event.deltaY === 0 || event.timeStamp - lastWheelAt < wheelPauseMs) return;
      lastWheelAt = event.timeStamp;
      weaponStep = Math.sign(event.deltaY);
    },
    { signal, passive: true },
  );
  document.addEventListener(
    'pointerlockchange',
    () => {
      mouseDeltaX = 0;
      if (!isLocked()) handlers.onPointerLockLost();
    },
    { signal },
  );

  return {
    consumeControls() {
      const controls: Controls = {
        forward: isHeld(forwardKeys) - isHeld(backwardKeys),
        strafe: isHeld(strafeRightKeys) - isHeld(strafeLeftKeys),
        turn: isHeld(turnRightKeys) - isHeld(turnLeftKeys),
        run: isHeld(runKeys) === 1,
        fire: hasFireRequest || isMouseFiring || held.has(fireKey),
        weaponSlot,
        weaponStep,
        mouseDeltaX,
      };
      weaponSlot = null;
      weaponStep = 0;
      mouseDeltaX = 0;
      hasFireRequest = false;
      return controls;
    },
    requestPointerLock,
    releaseAll,
    dispose() {
      listeners.abort();
      if (isLocked()) document.exitPointerLock();
    },
  };
}
