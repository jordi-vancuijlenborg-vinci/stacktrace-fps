import { balance } from '../config/balance';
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
}

/** Équipement d'un stagiaire le premier jour. */
export const firstDayLoadout: Loadout = {
  health: balance.player.health,
  armor: 0,
  weapons: ['consoleLog'],
  weapon: 'consoleLog',
  ammo: 0,
  reverts: 0,
};

export function packLoadout({ ammo, player, reverts, weapon, weapons }: GameState): Loadout {
  return {
    // Un niveau fini de justesse ne doit pas rendre le suivant injouable.
    health: Math.max(player.health, balance.player.minStartHealth),
    armor: player.armor,
    weapons: [...weapons],
    weapon,
    ammo,
    reverts,
  };
}
