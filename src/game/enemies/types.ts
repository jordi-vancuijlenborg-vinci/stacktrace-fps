import type { Vector } from '../../core/math';
import type { GameState } from '../simulation';

export type EnemyKind = 'nullPointer' | 'stackOverflow' | 'memoryLeak' | 'concurrentModification' | 'budget';

/** Ce qui n'appartient qu'au boss. */
export interface BossState {
  /** Nombre de fois où il s'est enregistré sous un nouveau nom. */
  phase: number;
  /** Secondes de répit restantes. */
  pause: number;
  /** Nombre de salves tirées, et temps avant la prochaine. */
  salvo: number;
  cooldown: number;
  /** Secondes de spirale restantes, et sa direction. */
  spiral: number;
  spiralAngle: number;
  /** Temps musical écoulé, en notes. */
  clock: number;
}

export interface Enemy {
  readonly id: number;
  readonly kind: EnemyKind;
  position: Vector;
  previousPosition: Vector;
  knockback: Vector;
  health: number;
  /** Taille par rapport à la taille de base de son espèce. */
  scale: number;
  /** Nombre de divisions subies. */
  generation: number;
  isAwake: boolean;
  age: number;
  attackCooldown: number;
  /** Temps écoulé depuis la dernière attaque et la dernière blessure, pour l'animation. */
  sinceAttack: number;
  sinceHurt: number;
  twin: Vector | null;
  teleportTimer: number;
  boss: BossState | null;
}

export interface EnemyBehavior {
  /** Appelé à chaque pas quand l'ennemi a repéré le joueur. */
  pursue(enemy: Enemy, state: GameState, seconds: number): void;
  /** Appelé à chaque pas, même endormi. */
  live?(enemy: Enemy, seconds: number): void;
  /** Appelé après une blessure non mortelle. */
  onHurt?(enemy: Enemy, state: GameState): void;
}
