import { budget } from './budget';
import { concurrentModification } from './concurrentModification';
import { memoryLeak } from './memoryLeak';
import { nullPointer } from './nullPointer';
import { stackOverflow } from './stackOverflow';
import type { EnemyBehavior, EnemyKind } from './types';

export const enemyBehaviors: Readonly<Record<EnemyKind, EnemyBehavior>> = {
  nullPointer,
  stackOverflow,
  memoryLeak,
  concurrentModification,
  budget,
};
