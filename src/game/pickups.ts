import { balance } from '../config/balance';
import type { Vector } from '../core/math';
import type { Enemy } from './enemies/types';
import type { GameState } from './simulation';
import { equipWeapon } from './weapons';

export type PickupKind = 'health' | 'outdatedDoc' | 'freshDoc' | 'tryCatch' | 'ammo' | 'gitRevert' | 'star' | 'key';

export interface Pickup {
  readonly id: number;
  readonly kind: PickupKind;
  readonly position: Vector;
  /** Porte ouverte par cette clé. */
  readonly lock?: string;
}

const { docs, health, reach } = balance.pickups;
const { tryCatch } = balance.weapons;

/** Ramasse ce qui est à portée. Un objet inutile pour l'instant reste au sol. */
export function stepPickups(state: GameState): void {
  const { position } = state.player;
  for (const pickup of state.pickups) {
    if (Math.hypot(pickup.position.x - position.x, pickup.position.y - position.y) > reach) continue;
    const amount = takePickup(state, pickup);
    if (amount === null) continue;
    state.pickups = state.pickups.filter((other) => other !== pickup);
    const { kind, lock = '' } = pickup;
    state.events.push({ type: 'pickupTaken', kind, amount, lock, position: { ...pickup.position } });
  }
}

/** Applique l'effet d'un objet et renvoie la quantité gagnée, ou null s'il ne sert à rien. */
function takePickup(state: GameState, { kind, lock }: Pickup): number | null {
  const { player, stats } = state;
  switch (kind) {
    case 'health': {
      const amount = Math.min(health.amount, balance.player.health - player.health);
      if (amount <= 0) return null;
      player.health += amount;
      return amount;
    }
    case 'outdatedDoc':
    case 'freshDoc': {
      const amount = Math.min(docs[kind], balance.player.maxArmor - player.armor);
      if (amount <= 0) return null;
      player.armor += amount;
      stats.docs += 1;
      if (kind === 'outdatedDoc') stats.outdatedDocs += 1;
      return amount;
    }
    case 'tryCatch':
    case 'ammo': {
      const isNewWeapon = kind === 'tryCatch' && !state.weapons.includes(kind);
      const supply = kind === 'tryCatch' ? tryCatch.startAmmo : tryCatch.ammoPerBox;
      const amount = Math.min(supply, tryCatch.maxAmmo - state.ammo);
      if (amount <= 0 && !isNewWeapon) return null;
      state.ammo += amount;
      if (isNewWeapon) {
        state.weapons.push('tryCatch');
        equipWeapon(state, 'tryCatch');
      }
      return amount;
    }
    case 'gitRevert':
      // Pas mise en main d'office : un tir en cours gâcherait la seule charge.
      if (!state.weapons.includes(kind)) state.weapons.push(kind);
      state.reverts += 1;
      return 1;
    case 'star':
      state.starTime = balance.star.seconds;
      // Le `git revert` ne tire pas tout seul : une arme à feu prend sa place.
      if (state.weapon === 'gitRevert') {
        equipWeapon(state, state.weapons.includes('tryCatch') ? 'tryCatch' : 'consoleLog');
      }
      return balance.star.seconds;
    case 'key':
      if (lock !== undefined) state.keys.push(lock);
      return 1;
  }
}

/**
 * Chaque bug corrigé remplit une jauge. Pleine, elle fait tomber un soin.
 * Contrairement à un tirage au sort, la fréquence reste la même d'une partie à l'autre.
 */
export function countTowardDrop(state: GameState, enemy: Enemy): void {
  state.dropProgress += health.dropProgress[enemy.kind];
  // La tolérance compense les arrondis : dix fois 0,1 doit bien faire 1.
  if (state.dropProgress < 1 - 1e-9) return;
  state.dropProgress -= 1;
  dropPickup(state, 'health', enemy.position);
}

export function dropPickup(state: GameState, kind: 'health' | 'ammo', position: Vector): void {
  state.pickups.push({ id: state.nextPickupId, kind, position: { ...position } });
  state.nextPickupId += 1;
  state.events.push({ type: 'pickupDropped', position: { ...position } });
}
