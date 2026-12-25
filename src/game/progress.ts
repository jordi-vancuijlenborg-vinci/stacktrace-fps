import { balance } from '../config/balance';
import { firstDayLoadout, type Loadout } from './loadout';
import { careerKeys, newCareer, type Career } from './report';
import { weaponKinds } from './weapons';

/** Équipement de départ de chaque niveau débloqué, dans l'ordre. Le premier niveau l'est toujours. */
export type Progress = Loadout[];

const storageKey = 'stacktrace.progress';
const { maxAmmo } = balance.weapons.tryCatch;
const { health, maxArmor, minStartHealth } = balance.player;
/** Largement plus que ce que contient le jeu : écarte seulement une valeur absurde. */
const maxReverts = 9;

function readNumber(value: unknown, lowest: number, highest: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return lowest;
  return Math.max(lowest, Math.min(highest, Math.round(value)));
}

function parseCareer(stored: unknown): Career {
  const career = { ...newCareer };
  if (typeof stored !== 'object' || stored === null) return career;
  const fields = stored as Record<string, unknown>;
  for (const key of careerKeys) career[key] = readNumber(fields[key], 0, 1e6);
  return career;
}

function parseLoadout(stored: unknown): Loadout | null {
  if (typeof stored !== 'object' || stored === null) return null;
  const fields = stored as Record<string, unknown>;
  const owned: readonly unknown[] = Array.isArray(fields.weapons) ? fields.weapons : [];
  const reverts = readNumber(fields.reverts, 0, maxReverts);
  const weapons = weaponKinds.filter(
    (kind) => kind === 'consoleLog' || (owned.includes(kind) && (kind !== 'gitRevert' || reverts > 0)),
  );
  return {
    health: readNumber(fields.health, minStartHealth, health),
    armor: readNumber(fields.armor, 0, maxArmor),
    weapons,
    weapon: weapons.find((kind) => kind === fields.weapon) ?? 'consoleLog',
    ammo: readNumber(fields.ammo, 0, maxAmmo),
    reverts: weapons.includes('gitRevert') ? reverts : 0,
    career: parseCareer(fields.career),
  };
}

/** Lit une progression enregistrée. Elle s'arrête au premier niveau absent, illisible ou qui n'existe pas. */
export function parseProgress(stored: string | null, levelCount: number): Progress {
  const progress: Progress = [firstDayLoadout];
  if (stored === null) return progress;
  try {
    const parsed: unknown = JSON.parse(stored);
    if (!Array.isArray(parsed)) return progress;
    for (const entry of parsed.slice(1, levelCount) as unknown[]) {
      const loadout = parseLoadout(entry);
      if (loadout === null) break;
      progress.push(loadout);
    }
  } catch {
    // Contenu illisible : on repart du premier niveau.
  }
  return progress;
}

// Le stockage peut être bloqué par le navigateur : la progression dure alors jusqu'au rechargement de la page.
export function loadProgress(levelCount: number): Progress {
  try {
    return parseProgress(localStorage.getItem(storageKey), levelCount);
  } catch {
    return parseProgress(null, levelCount);
  }
}

export function saveProgress(progress: Progress): void {
  try {
    localStorage.setItem(storageKey, JSON.stringify(progress));
  } catch {
    // Voir loadProgress.
  }
}
