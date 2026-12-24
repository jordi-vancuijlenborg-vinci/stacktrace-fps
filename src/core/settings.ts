import { display, type Precision } from '../config/display';

export interface Settings {
  precision: Precision;
  /** Dernier volume audible, de 1 à 100. Il est gardé quand le son est coupé. */
  volume: number;
  isMuted: boolean;
}

const defaultVolume = 80;

const storageKey = 'stacktrace.settings';
const precisions = Object.keys(display.precisionColumns) as Precision[];

export function nextPrecision(current: Precision): Precision {
  return precisions[(precisions.indexOf(current) + 1) % precisions.length] ?? current;
}

/** Volume réellement entendu, de 0 à 100. */
export function audibleVolume(settings: Settings): number {
  return settings.isMuted ? 0 : settings.volume;
}

/** Zéro coupe le son. Toute autre valeur le rétablit. */
export function changeVolume(settings: Settings, volume: number): void {
  settings.isMuted = volume <= 0;
  if (volume > 0) settings.volume = Math.min(100, Math.round(volume));
}

/** Lit des réglages enregistrés. Toute valeur absente ou inconnue est remplacée par celle par défaut. */
export function parseSettings(stored: string | null): Settings {
  const settings: Settings = { precision: display.defaultPrecision, volume: defaultVolume, isMuted: false };
  if (stored === null) return settings;
  try {
    const parsed: unknown = JSON.parse(stored);
    if (typeof parsed !== 'object' || parsed === null) return settings;
    const { isMuted, precision, volume } = parsed as Record<string, unknown>;
    settings.precision = precisions.find((name) => name === precision) ?? settings.precision;
    if (typeof volume === 'number' && volume >= 1 && volume <= 100) settings.volume = Math.round(volume);
    settings.isMuted = isMuted === true;
  } catch {
    // Contenu illisible : on garde les réglages par défaut.
  }
  return settings;
}

// Le stockage peut être bloqué par le navigateur : le jeu fonctionne alors sans mémoriser les réglages.
export function loadSettings(): Settings {
  try {
    return parseSettings(localStorage.getItem(storageKey));
  } catch {
    return parseSettings(null);
  }
}

export function saveSettings(settings: Settings): void {
  try {
    localStorage.setItem(storageKey, JSON.stringify(settings));
  } catch {
    // Voir loadSettings.
  }
}
