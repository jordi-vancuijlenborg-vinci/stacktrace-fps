import { describe, expect, it } from 'vitest';
import { balance } from '../src/config/balance';
import { damageEnemy } from '../src/game/damage';
import { findBoss } from '../src/game/enemies/bossState';
import type { Enemy } from '../src/game/enemies/types';
import { launchProjectile } from '../src/game/projectiles';
import { createGame, stepGame, takeEvents, type GameState } from '../src/game/simulation';
import { advanceGame, createTestLevel, idle, stepSeconds } from './helpers';

const tuning = balance.enemies.budget;
const { projectiles } = balance;
const still = { x: 0, y: 0 };

/** Grande salle vide. Le boss est à droite, la sortie juste derrière le joueur. */
function startFight(): { state: GameState; boss: Enemy } {
  const floor = `#${'.'.repeat(15)}#`;
  const state = createGame(createTestLevel(
    '#'.repeat(17), floor, floor, floor, floor, floor,
    `@>${'.'.repeat(9)}x....#`,
    floor, floor, floor, floor, floor, '#'.repeat(17),
  ));
  const boss = findBoss(state);
  if (boss === null) throw new Error('aucun boss');
  return { state, boss };
}

describe('budget_FINAL_v7(2).xlsx', () => {
  it('attend un instant, puis tire des #REF! vers le joueur', () => {
    const { state } = startFight();
    advanceGame(state, {}, 0.5);
    expect(state.projectiles).toHaveLength(0);
    advanceGame(state, {}, tuning.pauseSeconds);
    expect(state.projectiles.length).toBeGreaterThanOrEqual(3);
    expect(state.projectiles.every(({ kind, velocity }) => kind === 'ref' && velocity.x < 0)).toBe(true);
  });

  it('s’enregistre sous un nouveau nom à chaque seuil, avec des renforts et de quoi se soigner', () => {
    const { state, boss } = startFight();
    advanceGame(state, {}, 0.1);
    takeEvents(state);
    damageEnemy(state, boss, tuning.health * 0.4, still);
    expect(boss.boss?.phase).toBe(1);
    expect(state.enemies.length).toBeGreaterThan(1);
    expect(state.pickups.map(({ kind }) => kind)).toEqual(['health', 'ammo']);
    damageEnemy(state, boss, tuning.health * 0.3, still);
    expect(boss.boss?.phase).toBe(2);
    expect(takeEvents(state).filter(({ type }) => type === 'bossPhase')).toHaveLength(2);
  });

  it('emporte ses macros et ses projectiles en mourant', () => {
    const { state, boss } = startFight();
    advanceGame(state, {}, 0.1);
    damageEnemy(state, boss, tuning.health * 0.4, still);
    expect(state.projectiles.length).toBeGreaterThan(0);
    damageEnemy(state, boss, Infinity, still);
    expect(state.enemies).toHaveLength(0);
    expect(state.projectiles).toHaveLength(0);
    expect(takeEvents(state).filter(({ type }) => type === 'bossDied')).toHaveLength(1);
  });

  it('garde la sortie fermée tant qu’il est debout', () => {
    const { state, boss } = startFight();
    advanceGame(state, { forward: -1 }, 0.5);
    expect(state.isFinished).toBe(false);
    expect(takeEvents(state).filter(({ type }) => type === 'exitDenied')).toHaveLength(1);
    damageEnemy(state, boss, Infinity, still);
    advanceGame(state, { forward: -1 }, 0.5);
    expect(state.isFinished).toBe(true);
  });

  it('ne perd qu’une partie de sa vie face à un git revert, et une seule fois', () => {
    const { state, boss } = startFight();
    state.weapons.push('gitRevert');
    Object.assign(state, { weapon: 'gitRevert', reverts: 1 });
    stepGame(state, { ...idle, fire: true }, stepSeconds);
    advanceGame(state, {}, 1.5);
    expect(boss.health).toBeCloseTo(tuning.health * (1 - tuning.revertShare));
    expect(state).toMatchObject({ revert: null, weapon: 'consoleLog' });
    expect(state.stats.reverted).toBe(0);
  });
});

describe('projectiles', () => {
  it('blessent le joueur, puis disparaissent', () => {
    const state = createGame(createTestLevel('#######', '#>....#', '#######'));
    launchProjectile(state, 'ref', { x: 4.5, y: 1.5 }, Math.PI);
    advanceGame(state, {}, 1);
    expect(state.player.health).toBe(balance.player.health - projectiles.damage);
    expect(state.projectiles).toHaveLength(0);
  });

  it('s’arrêtent contre un mur', () => {
    const state = createGame(createTestLevel('########', '#>.#...#', '########'));
    launchProjectile(state, 'ref', { x: 5.5, y: 1.5 }, Math.PI);
    advanceGame(state, {}, 1.5);
    expect(state.player.health).toBe(balance.player.health);
    expect(state.projectiles).toHaveLength(0);
  });

  it('s’évitent en faisant un pas de côté', () => {
    const state = createGame(createTestLevel('########', '#......#', '#>.....#', '#......#', '########'));
    launchProjectile(state, 'ref', { x: 6.5, y: 2.5 }, Math.PI);
    advanceGame(state, { strafe: 1 }, 1.5);
    expect(state.player.health).toBe(balance.player.health);
  });
});
