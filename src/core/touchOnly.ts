export interface TouchOnly {
  /** Vrai sur un téléphone ou une tablette sans souris. */
  readonly isActive: boolean;
  dispose(): void;
}

/** Surveille les pointeurs disponibles : une souris peut être branchée en cours de route. */
export function watchTouchOnly(onChange: () => void): TouchOnly {
  const touch = window.matchMedia('(any-pointer: coarse)');
  const mouse = window.matchMedia('(any-pointer: fine)');
  mouse.addEventListener('change', onChange);
  return {
    get isActive() {
      return touch.matches && !mouse.matches;
    },
    dispose() {
      mouse.removeEventListener('change', onChange);
    },
  };
}
