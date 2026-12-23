import { describe, expect, it } from 'vitest';
import { balance } from '../src/config/balance';
import { damageEnemy, damagePlayer } from '../src/game/damage';
import { createGame, stepGame, takeEvents, type GameState } from '../src/game/simulation';
import { traceShot } from '../src/game/weapons';
import { advanceGame, createTestLevel, idle, stepSeconds } from './helpers';

const { consoleLog } = balance.weapons;
const noPush = { x: 0, y: 0 };

function createCombat(...rows: string[]): GameState {
  return createGame(createTestLevel(...rows));
}

function firstEnemy(state: GameState) {
  const [enemy] = state.enemies;
  if (enemy === undefined) throw new Error('aucun ennemi');
  return enemy;
}

describe('traceShot', () => {
  const shoot = (state: GameState, angle: number) =>
    traceShot(state.level.grid, state.enemies, state.player.position, angle, consoleLog.range, 0);

  it("touche l'ennemi le plus proche sur la ligne de visée", () => {
    const state = createCombat('##########', '#>...m..s#', '##########');
    expect(shoot(state, 0).enemy?.kind).toBe('memoryLeak');
  });

  it("s'arrête au premier mur", () => {
    const state = createCombat('##########', '#>..#.m..#', '##########');
    const shot = shoot(state, 0);
    expect(shot.enemy).toBeNull();
    expect(shot.position.x).toBeCloseTo(4);
  });

  it('rate un ennemi à côté ou derrière', () => {
    const state = createCombat('##########', '#m..>....#', '##########');
    expect(shoot(state, 0).enemy).toBeNull();
    expect(shoot(state, Math.PI).enemy?.kind).toBe('memoryLeak');
    expect(shoot(state, Math.PI + 0.3).enemy).toBeNull();
  });
});

describe('tir', () => {
  it('respecte la cadence quand la gâchette reste enfoncée', () => {
    const state = createCombat('#####', '#>..#', '#####');
    advanceGame(state, { fire: true }, 2);
    expect(state.stats.shots).toBeGreaterThanOrEqual(Math.floor(2 / consoleLog.interval) - 1);
    expect(state.stats.shots).toBeLessThanOrEqual(Math.ceil(2 / consoleLog.interval));
  });

  it("signale l'impact sur un mur ou sur un ennemi", () => {
    const wall = createCombat('#####', '#>..#', '#####');
    stepGame(wall, { ...idle, fire: true }, stepSeconds);
    expect(takeEvents(wall).map((event) => event.type)).toEqual(['shotFired', 'wallHit']);
    expect(takeEvents(wall)).toEqual([]);

    const enemy = createCombat('######', '#>..m#', '######');
    stepGame(enemy, { ...idle, fire: true }, stepSeconds);
    expect(takeEvents(enemy).map((event) => event.type)).toContain('enemyHit');
    expect(enemy.stats.hits).toBe(1);
  });
});

describe('dégâts', () => {
  it("retire de la vie, repousse et réveille l'ennemi, puis le tue", () => {
    const state = createCombat('##########', '#>..#.n..#', '##########');
    const enemy = firstEnemy(state);
    damageEnemy(state, enemy, 5, { x: 2, y: 0 });
    expect(enemy).toMatchObject({ health: balance.enemies.nullPointer.health - 5, isAwake: true });
    expect(enemy.knockback.x).toBe(2);

    damageEnemy(state, enemy, 999, noPush);
    expect(state.enemies).toEqual([]);
    expect(state.stats.kills).toBe(1);

    damageEnemy(state, enemy, 5, noPush);
    expect(state.stats.kills).toBe(1);
  });

  it('arrête la partie quand le joueur tombe à zéro, sans vie négative', () => {
    const state = createCombat('#####', '#>.n#', '#####');
    const enemy = firstEnemy(state);
    damagePlayer(state, 30, enemy);
    expect(state.player.health).toBe(70);
    damagePlayer(state, 500, enemy);
    damagePlayer(state, 10, enemy);
    expect(state.player.health).toBe(0);
    expect(state.killer).toBe('nullPointer');
    expect(takeEvents(state).filter((event) => event.type === 'playerDied')).toHaveLength(1);

    const { time } = state;
    advanceGame(state, { forward: 1 }, 1);
    expect(state.time).toBe(time);
  });

  it("limite la fréquence d'attaque d'un ennemi au contact", () => {
    const state = createCombat('####', '#>n#', '####');
    advanceGame(state, {}, 2);
    const { attackInterval, damage } = balance.enemies.nullPointer;
    const attacks = state.stats.damageTaken / damage;
    expect(attacks).toBeGreaterThanOrEqual(2);
    expect(attacks).toBeLessThanOrEqual(Math.ceil(2 / attackInterval));
  });
});

describe('ennemis', () => {
  it('NullPointerException contourne les murs pour rejoindre le joueur', () => {
    const state = createCombat(
      '#########',
      '#>..#..n#',
      '#...#...#',
      '#...#...#',
      '#.......#',
      '#########',
    );
    firstEnemy(state).isAwake = true;
    advanceGame(state, {}, 6);
    expect(state.stats.damageTaken).toBeGreaterThan(0);
  });

  it("reste endormi tant qu'il ne voit ni n'entend le joueur", () => {
    const state = createCombat('##########', '#>..#...n#', '#...#....#', '#........#', '##########');
    advanceGame(state, {}, 2);
    expect(firstEnemy(state).isAwake).toBe(false);
    advanceGame(state, { fire: true }, 0.1);
    expect(firstEnemy(state).isAwake).toBe(false);
  });

  it('StackOverflowError se divise en deux, puis atteint sa limite', () => {
    const state = createCombat('##########', '#>.......#', '#......s.#', '#........#', '##########');
    const { health, maxGeneration } = balance.enemies.stackOverflow;
    damageEnemy(state, firstEnemy(state), 10, noPush);
    expect(state.enemies).toHaveLength(2);
    expect(state.enemies.map((enemy) => enemy.health)).toEqual([(health - 10) / 2, (health - 10) / 2]);
    expect(new Set(state.enemies.map((enemy) => enemy.id)).size).toBe(2);

    let shots = 1;
    while (state.enemies.length > 0 && shots < 100) {
      damageEnemy(state, firstEnemy(state), 10, noPush);
      expect(state.enemies.every((enemy) => enemy.generation <= maxGeneration)).toBe(true);
      shots += 1;
    }
    expect(state.stats.kills).toBe(2 ** maxGeneration);
  });

  it('MemoryLeak grossit et se renforce même endormie, jusqu’à un plafond', () => {
    const state = createCombat('##########', '#>..#..m.#', '##########');
    const { maxHealth, maxScale } = balance.enemies.memoryLeak;
    const enemy = firstEnemy(state);
    const { health } = enemy;
    advanceGame(state, {}, 5);
    expect(enemy.scale).toBeGreaterThan(1);
    expect(enemy.health).toBeGreaterThan(health);
    advanceGame(state, {}, 300);
    expect(enemy).toMatchObject({ health: maxHealth, scale: maxScale });
  });

  it('ConcurrentModificationException saute entre ses deux positions', () => {
    const state = createCombat('############', '#>........c#', '#..........#', '#.........d#', '############');
    const enemy = firstEnemy(state);
    damageEnemy(state, enemy, 5, noPush);
    expect(enemy.position).toEqual({ x: 10.5, y: 3.5 });
    expect(enemy.twin).toEqual({ x: 10.5, y: 1.5 });
    takeEvents(state);
    advanceGame(state, {}, balance.enemies.concurrentModification.teleportInterval + 0.1);
    expect(takeEvents(state).filter((event) => event.type === 'enemyTeleported')).toHaveLength(1);
    expect(enemy.position.y).toBeLessThan(2.5);
  });
});
