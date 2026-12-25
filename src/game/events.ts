import type { Vector } from '../core/math';
import type { EnemyKind } from './enemies/types';
import type { PickupKind } from './pickups';
import type { ProjectileKind } from './projectiles';
import type { GunKind, WeaponKind } from './weapons';

/** Ce qui peut achever le joueur. */
export type Killer = EnemyKind | 'trap';

/** Ce qui vient de se passer dans la simulation. Le rendu et le son s'en servent, sans jamais la modifier. */
export type GameEvent =
  | { type: 'shotFired'; weapon: GunKind; isAutomatic: boolean }
  | { type: 'weaponChanged'; weapon: WeaponKind }
  | { type: 'ammoEmpty' }
  | { type: 'revertStarted'; count: number }
  | { type: 'revertRefused' }
  | { type: 'revertResisted'; position: Vector }
  | { type: 'wallHit'; position: Vector }
  | { type: 'enemyAwake'; kind: EnemyKind; position: Vector }
  | { type: 'enemyHit'; kind: EnemyKind; position: Vector; size: number }
  | { type: 'enemySplit'; position: Vector }
  | { type: 'enemyTeleported'; from: Vector; to: Vector; size: number }
  | { type: 'enemyDied'; kind: EnemyKind; position: Vector; size: number }
  | { type: 'playerHurt'; damage: number; from: Vector }
  | { type: 'playerDied'; killer: Killer }
  | { type: 'pickupTaken'; kind: PickupKind; amount: number; lock: string; position: Vector }
  | { type: 'pickupDropped'; position: Vector }
  | { type: 'doorOpened'; lock: string; position: Vector }
  | { type: 'doorDenied'; lock: string; position: Vector }
  | { type: 'trapTouched'; position: Vector }
  | { type: 'starBeat'; beat: number; isEnding: boolean }
  | { type: 'starEnded' }
  | { type: 'projectileFired'; kind: ProjectileKind; position: Vector }
  | { type: 'projectileBurst'; position: Vector }
  | { type: 'bossPhase'; phase: number; position: Vector }
  | { type: 'bossBeat'; beat: number; phase: number }
  | { type: 'bossDied'; position: Vector; size: number }
  | { type: 'exitDenied' }
  | { type: 'levelFinished' };
