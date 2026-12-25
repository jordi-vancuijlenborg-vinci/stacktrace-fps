import { balance } from '../../config/balance';
import { moveWithCollisions } from '../../world/collision';
import { hasLineOfSight } from '../../world/raycast';
import { dropPickup } from '../pickups';
import { launchProjectile } from '../projectiles';
import type { GameState } from '../simulation';
import { bodyRadius, createEnemy } from './enemy';
import type { BossState, Enemy, EnemyBehavior, EnemyKind } from './types';

const tuning = balance.enemies.budget;
/** Bugs que chaque nouvelle version apporte avec elle. */
const macros: readonly (readonly EnemyKind[])[] = [
  ['nullPointer', 'nullPointer'],
  ['stackOverflow', 'nullPointer'],
];

/** `budget_FINAL_v7(2).xlsx` : tourne autour du joueur, à bonne distance, et l'arrose d'erreurs. */
export const budget: EnemyBehavior = {
  pursue(enemy, state, seconds) {
    const { boss } = enemy;
    if (boss === null) return;
    beatTime(boss, state, seconds);
    boss.pause = Math.max(0, boss.pause - seconds);
    if (boss.pause > 0) return;
    move(enemy, boss, state, seconds);
    attack(enemy, boss, state, seconds);
  },
  onHurt(enemy, state) {
    const { boss } = enemy;
    if (boss === null) return;
    for (;;) {
      const threshold = tuning.phases[boss.phase];
      if (threshold === undefined || enemy.health > tuning.health * threshold) return;
      startNextPhase(enemy, boss, state);
    }
  },
};

/** Bat la mesure pour la musique, de plus en plus vite. */
function beatTime(boss: BossState, state: GameState, seconds: number): void {
  const before = Math.floor(boss.clock);
  boss.clock += (seconds / tuning.beatSeconds) * (1 + boss.phase * 0.14);
  const beat = Math.floor(boss.clock);
  if (beat !== before) state.events.push({ type: 'bossBeat', beat, phase: boss.phase });
}

function move(enemy: Enemy, boss: BossState, state: GameState, seconds: number): void {
  const { grid } = state.level;
  const isPlayerVisible = hasLineOfSight(grid, enemy.position, state.player.position);
  const target = isPlayerVisible ? state.player.position : state.flow.nextStep(enemy.position);
  if (target === null) return;
  const gapX = target.x - enemy.position.x;
  const gapY = target.y - enemy.position.y;
  const gap = Math.hypot(gapX, gapY) || 1;
  // Visible, il garde ses distances et tourne. Caché, il vient chercher le joueur.
  const approach = isPlayerVisible ? Math.max(-1, Math.min(1, (gap - tuning.keepDistance) / 1.5)) : 1;
  const orbit = isPlayerVisible ? Math.sin(enemy.age * 0.55) : 0;
  const speed = tuning.speed * (1 + boss.phase * tuning.phaseSpeedBonus);
  const moveX = ((gapX * approach - gapY * orbit) / gap) * speed;
  const moveY = ((gapY * approach + gapX * orbit) / gap) * speed;
  enemy.position = moveWithCollisions(grid, enemy.position, moveX * seconds, moveY * seconds, bodyRadius(enemy));
}

function attack(enemy: Enemy, boss: BossState, state: GameState, seconds: number): void {
  const { position } = enemy;
  if (boss.spiral > 0) {
    const shotsBefore = Math.floor(boss.spiral / tuning.spiral.interval);
    boss.spiral = Math.max(0, boss.spiral - seconds);
    boss.spiralAngle += tuning.spiral.turnSpeed * seconds;
    if (Math.floor(boss.spiral / tuning.spiral.interval) === shotsBefore) return;
    for (let arm = 0; arm < tuning.spiral.arms; arm += 1) {
      launchProjectile(state, 'na', position, boss.spiralAngle + (arm / tuning.spiral.arms) * Math.PI * 2);
    }
    state.events.push({ type: 'projectileFired', kind: 'na', position: { ...position } });
    return;
  }

  boss.cooldown -= seconds;
  if (boss.cooldown > 0 || !hasLineOfSight(state.level.grid, position, state.player.position)) return;
  boss.cooldown = tuning.salvoIntervals[boss.phase] ?? 1;
  boss.salvo += 1;
  enemy.sinceAttack = 0;
  const aim = Math.atan2(state.player.position.y - position.y, state.player.position.x - position.x);
  // Chaque version ajoute une façon de tirer, sans jamais retirer les anciennes.
  if (boss.phase >= 2 && boss.salvo % 4 === 0) {
    boss.spiral = tuning.spiral.seconds;
    boss.spiralAngle = aim + Math.PI / 4;
  } else if (boss.phase >= 1 && boss.salvo % 2 === 0) {
    fireRing(enemy, state, aim);
  } else {
    fireFan(enemy, state, aim, boss.phase === 0 ? 3 : 5);
  }
}

function fireFan(enemy: Enemy, state: GameState, aim: number, count: number): void {
  for (let index = 0; index < count; index += 1) {
    launchProjectile(state, 'ref', enemy.position, aim + (index - (count - 1) / 2) * tuning.fanSpread);
  }
  state.events.push({ type: 'projectileFired', kind: 'ref', position: { ...enemy.position } });
}

/** Une couronne complète. Le joueur est toujours visé par l'intervalle entre deux projectiles. */
function fireRing(enemy: Enemy, state: GameState, aim: number): void {
  for (let index = 0; index < tuning.ringCount; index += 1) {
    launchProjectile(state, 'div', enemy.position, aim + ((index + 0.5) / tuning.ringCount) * Math.PI * 2);
  }
  state.events.push({ type: 'projectileFired', kind: 'div', position: { ...enemy.position } });
}

/** Enregistrer sous : une version de plus, des macros, et de quoi tenir jusqu'à la suivante. */
function startNextPhase(enemy: Enemy, boss: BossState, state: GameState): void {
  const { position } = enemy;
  const spawned = macros[boss.phase] ?? [];
  boss.phase += 1;
  boss.pause = tuning.pauseSeconds;
  boss.spiral = 0;
  boss.cooldown = 0;
  spawned.forEach((kind, index) => {
    const macro = createEnemy(state.nextEnemyId, kind, position, null);
    const angle = (index / spawned.length) * Math.PI * 2 + state.player.angle + Math.PI / 2;
    state.nextEnemyId += 1;
    macro.isAwake = true;
    macro.attackCooldown = 1;
    macro.knockback = { x: Math.cos(angle) * 9, y: Math.sin(angle) * 9 };
    state.enemies.push(macro);
  });
  dropPickup(state, 'health', { x: position.x - 0.4, y: position.y });
  dropPickup(state, 'ammo', { x: position.x + 0.4, y: position.y });
  fireRing(enemy, state, 0);
  state.events.push({ type: 'bossPhase', phase: boss.phase, position: { ...position } });
}
