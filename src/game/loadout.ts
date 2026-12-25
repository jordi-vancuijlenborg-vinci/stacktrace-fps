import { balance } from '../config/balance';
import { extendCareer, newCareer, type Career } from './report';
import type { GameState } from './simulation';
import type { WeaponKind } from './weapons';

/** Ce que le joueur garde d'un niveau à l'autre. Les clés, elles, restent sur place. */
export interface Loadout {
  readonly health: number;
  readonly armor: number;
  readonly weapons: readonly WeaponKind[];
  readonly weapon: WeaponKind;
  readonly ammo: number;
  readonly reverts: number;
  /** Statistiques des niveaux déjà finis, pour l'évaluation de stage. */
  readonly career: Readonly<Career>;
}

/** Équipement d'un stagiaire le premier jour. */
export const firstDayLoadout: Loadout = {
  health: balance.player.health,
  armor: 0,
  weapons: ['consoleLog'],
  weapon: 'consoleLog',
  ammo: 0,
  reverts: 0,
  career: newCareer,
};

export function packLoadout(state: GameState): Loadout {
  const { ammo, player, reverts, weapon, weapons } = state;
  // La sortie peut être franchie pendant la vague du dernier `git revert` : l'arme est déjà vide.
  const kept = weapons.filter((kind) => kind !== 'gitRevert' || reverts > 0);
  return {
    // Un niveau fini de justesse ne doit pas rendre le suivant injouable.
    health: Math.max(player.health, balance.player.minStartHealth),
    armor: player.armor,
    weapons: kept,
    weapon: kept.includes(weapon) ? weapon : 'consoleLog',
    ammo,
    reverts,
    career: extendCareer(state.career, state),
  };
}

/** Même départ, avec un échec de plus au dossier. */
export function recordCrash(loadout: Loadout): Loadout {
  const { career } = loadout;
  return { ...loadout, career: { ...career, crashes: career.crashes + 1 } };
}
