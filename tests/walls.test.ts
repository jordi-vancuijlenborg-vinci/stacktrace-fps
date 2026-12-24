import { describe, expect, it } from 'vitest';
import { balance } from '../src/config/balance';
import { createGame, takeEvents, type GameState } from '../src/game/simulation';
import { parseLevel } from '../src/world/grid';
import { advanceGame, createTestLevel } from './helpers';

const { traps } = balance.walls;

function typesOf(state: GameState): string[] {
  return takeEvents(state).map((event) => event.type);
}

describe('portes', () => {
  const locks = [{ door: '1', key: 'a', name: 'PROD' }];
  const createHall = (...rows: string[]): GameState => createGame(parseLevel({ name: 'test', rows, signs: {}, locks }));

  it('refuse le passage sans la clé, sans répéter le message à chaque pas', () => {
    const state = createHall('########', '#a.>.1.#', '########');
    advanceGame(state, { forward: 1 }, 1);
    expect(state.player.position.x).toBeLessThan(5);
    expect(typesOf(state)).toEqual(['doorDenied']);
  });

  it('s’ouvre avec la clé, et se referme quand on recommence', () => {
    const level = parseLevel({ name: 'test', rows: ['########', '#>.a.1.#', '########'], signs: {}, locks });
    const state = createGame(level);
    advanceGame(state, { forward: 1 }, 3);
    expect(state.keys).toEqual(['PROD']);
    expect(state.player.position.x).toBeGreaterThan(6);
    expect(typesOf(state)).toEqual(['pickupTaken', 'doorOpened']);
    expect(state.openings).toEqual([]);

    const restarted = createGame(level);
    restarted.pickups = [];
    advanceGame(restarted, { forward: 1 }, 3);
    expect(restarted.player.position.x).toBeLessThan(5);
  });

  it('isole les ennemis tant qu’elle est fermée, puis leur ouvre un chemin', () => {
    const state = createHall('########', '#>a#.m##', '#..1..##', '########');
    const [enemy] = state.enemies;
    if (enemy === undefined) throw new Error('aucun ennemi');
    advanceGame(state, { fire: true }, 0.2);
    expect(enemy.isAwake).toBe(false);
    expect(state.flow.distanceFrom(enemy.position)).toBe(Infinity);
    state.keys.push('PROD');
    state.player.position = { x: 2.5, y: 2.5 };
    advanceGame(state, {}, 0.1);
    expect(state.flow.distanceFrom(enemy.position)).toBeLessThan(6);
  });
});

describe('mur « ne pas toucher »', () => {
  it('ne fait rien à celui qui passe au milieu du couloir', () => {
    const state = createGame(createTestLevel('#%%%%%#', '#>....#', '#%%%%%#'));
    advanceGame(state, { forward: 1 }, 1.5);
    expect(state.player.health).toBe(balance.player.health);
  });

  it('blesse, repousse et réveille le voisinage, puis laisse le temps de reculer', () => {
    const state = createGame(createTestLevel('#######', '#.>...%', '#####.#', '#m....#', '#######'));
    advanceGame(state, { forward: 1 }, 1);
    expect(state.player.health).toBe(balance.player.health - traps.damage);
    expect(state.stats.trapsTouched).toBe(1);
    expect(state.enemies[0]?.isAwake).toBe(true);
    expect(typesOf(state)).toContain('trapTouched');
  });

  it('peut achever le joueur, et le dit', () => {
    const state = createGame(createTestLevel('#####', '#.>.%', '#####'));
    state.player.health = 5;
    advanceGame(state, { forward: 1 }, 1);
    expect(state.killer).toBe('trap');
    expect(typesOf(state)).toContain('playerDied');
  });
});

describe('sortie', () => {
  it('termine le niveau au contact et fige la partie', () => {
    const state = createGame(createTestLevel('######', '#>...@', '######'));
    advanceGame(state, { forward: 1 }, 2);
    expect(state.isFinished).toBe(true);
    expect(typesOf(state)).toEqual(['levelFinished']);
    const { time } = state;
    advanceGame(state, { forward: -1 }, 1);
    expect(state.time).toBe(time);
  });
});
