import { display, type Precision } from '../config/display';

export interface Settings {
  precision: Precision;
  isMuted: boolean;
}

const storageKey = 'stacktrace.settings';
const precisions = Object.keys(display.precisionColumns) as Precision[];

export function nextPrecision(current: Precision): Precision {
  return precisions[(precisions.indexOf(current) + 1) % precisions.length] ?? current;
}

/** Lit des réglages enregistrés. Toute valeur absente ou inconnue est remplacée par celle par défaut. */
export function parseSettings(stored: string | null): Settings {
  const settings: Settings = { precision: display.defaultPrecision, isMuted: false };
  if (stored === null) return settings;
  try {
    const parsed: unknown = JSON.parse(stored);
    if (typeof parsed !== 'object' || parsed === null) return settings;
    const { isMuted, precision } = parsed as Record<string, unknown>;
    settings.precision = precisions.find((name) => name === precision) ?? settings.precision;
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
