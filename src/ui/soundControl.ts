import { audibleVolume, changeVolume, type Settings } from '../core/settings';
import { text } from '../text/fr';

export interface SoundControl {
  /** Remet l'affichage en accord avec les réglages, par exemple après la touche M. */
  refresh(): void;
  setHidden(isHidden: boolean): void;
  dispose(): void;
}

export interface SoundControlHandlers {
  onToggle(): void;
  /** Appelé pendant le glissement du curseur. */
  onChange(): void;
  /** Appelé quand le joueur relâche le curseur. */
  onCommit(): void;
}

const icon = `
  <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5">
    <path d="M2.5 7.5h3.2L10.5 3.5v13L5.7 12.5H2.5z" fill="currentColor" stroke-linejoin="round" />
    <path class="wave-low" d="M13 7.3a3.8 3.8 0 0 1 0 5.4" />
    <path class="wave-high" d="M15.3 5a7 7 0 0 1 0 10" />
    <path class="slash-gap" d="M3 2.5l14.5 15" />
    <path class="slash" d="M3 2.5l14.5 15" />
  </svg>`;

/** Haut-parleur et curseur de volume, affichés dans les menus. */
export function createSoundControl(
  container: HTMLElement,
  settings: Settings,
  handlers: SoundControlHandlers,
): SoundControl {
  const root = document.createElement('div');
  root.className = 'sound';
  const button = document.createElement('button');
  button.type = 'button';
  button.innerHTML = icon;
  const slider = document.createElement('input');
  slider.type = 'range';
  slider.min = '0';
  slider.max = '100';
  slider.step = '1';
  slider.setAttribute('aria-label', text.sound.volume);
  const value = document.createElement('output');
  root.append(button, slider, value);
  container.append(root);

  const refresh = (): void => {
    const volume = audibleVolume(settings);
    slider.value = String(volume);
    slider.style.setProperty('--level', `${volume}%`);
    slider.setAttribute('aria-valuetext', `${volume} %`);
    value.textContent = `${volume} %`;
    root.dataset.level = volume === 0 ? 'muted' : volume <= 50 ? 'low' : 'high';
    button.setAttribute('aria-label', settings.isMuted ? text.sound.unmute : text.sound.mute);
    button.title = settings.isMuted ? text.sound.unmute : text.sound.mute;
  };
  refresh();

  button.addEventListener('click', (event) => {
    handlers.onToggle();
    // Après un clic de souris, Entrée doit lancer la partie et non réactiver le bouton.
    if (event.detail > 0) button.blur();
  });
  let volumeBeforeDrag: number | null = null;
  slider.addEventListener('input', () => {
    volumeBeforeDrag ??= settings.volume;
    changeVolume(settings, Number(slider.value));
    refresh();
    handlers.onChange();
  });
  slider.addEventListener('change', () => {
    // Glisser jusqu'à zéro coupe le son : le réactiver rend le volume d'avant le geste.
    if (settings.isMuted && volumeBeforeDrag !== null) settings.volume = volumeBeforeDrag;
    volumeBeforeDrag = null;
    handlers.onCommit();
  });
  slider.addEventListener('pointerup', () => slider.blur());

  return {
    refresh,
    setHidden(isHidden) {
      root.hidden = isHidden;
    },
    dispose() {
      root.remove();
    },
  };
}
