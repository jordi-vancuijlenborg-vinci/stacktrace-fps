import type { Vector } from '../core/math';
import type { EnemyKind } from './enemies/types';

/** Ce qui vient de se passer dans la simulation. Le rendu et le son s'en servent, sans jamais la modifier. */
export type GameEvent =
  | { type: 'shotFired' }
  | { type: 'wallHit'; position: Vector }
  | { type: 'enemyAwake'; kind: EnemyKind; position: Vector }
  | { type: 'enemyHit'; kind: EnemyKind; position: Vector; size: number }
  | { type: 'enemySplit'; position: Vector }
  | { type: 'enemyTeleported'; from: Vector; to: Vector; size: number }
  | { type: 'enemyDied'; kind: EnemyKind; position: Vector; size: number }
  | { type: 'playerHurt'; damage: number; from: Vector }
  | { type: 'playerDied'; killer: EnemyKind }
  | { type: 'pickupTaken'; amount: number; position: Vector }
  | { type: 'pickupDropped'; position: Vector };
