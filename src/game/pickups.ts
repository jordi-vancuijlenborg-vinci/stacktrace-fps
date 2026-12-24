import { balance } from '../config/balance';
import type { Vector } from '../core/math';
import type { Enemy } from './enemies/types';
import type { GameState } from './simulation';

export type PickupKind = 'health';

export interface Pickup {
  readonly id: number;
  readonly kind: PickupKind;
  readonly position: Vector;
}

const { health } = balance.pickups;

/** Ramasse ce qui est à portée. Un soin reste au sol tant que le joueur n'en a pas besoin. */
export function stepPickups(state: GameState): void {
  const { player } = state;
  for (const pickup of state.pickups) {
    if (player.health >= balance.player.health) return;
    const gapX = pickup.position.x - player.position.x;
    const gapY = pickup.position.y - player.position.y;
    if (Math.hypot(gapX, gapY) > health.reach) continue;
    const amount = Math.min(health.amount, balance.player.health - player.health);
    player.health += amount;
    state.pickups = state.pickups.filter((other) => other !== pickup);
    state.events.push({ type: 'pickupTaken', amount, position: { ...pickup.position } });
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
  state.pickups.push({ id: state.nextPickupId, kind: 'health', position: { ...enemy.position } });
  state.nextPickupId += 1;
  state.events.push({ type: 'pickupDropped', position: { ...enemy.position } });
}
