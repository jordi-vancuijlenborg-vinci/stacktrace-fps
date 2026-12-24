import { describe, expect, it } from 'vitest';
import { createGame, stepGame, takeEvents, type GameState } from '../src/game/simulation';
import { findRoom } from '../src/game/revert';
import { summarizeRun } from '../src/game/report';
import { parseLevel } from '../src/world/grid';
import { advanceGame, createTestLevel, idle, stepSeconds } from './helpers';

/** Deux pièces séparées par une porte. Le joueur est dans celle de gauche. */
const twoRooms = parseLevel({
  name: 'test',
  rows: ['############', '#>a.s.1.n.n#', '#..m..##..n#', '############'],
  signs: {},
  locks: [{ door: '1', key: 'a', name: 'PROD' }],
});

function equip(state: GameState): GameState {
  state.weapons.push('gitRevert');
  state.reverts = 1;
  state.weapon = 'gitRevert';
  // Personne ne bouge ni n'attaque : seule la vague compte.
  for (const enemy of state.enemies) enemy.attackCooldown = 60;
  return state;
}
const eventsOf = (state: GameState, type: string): unknown[] =>
  takeEvents(state).filter((event) => event.type === type);

describe('git revert', () => {
  it('corrige tous les bugs de la pièce, et aucun derrière la porte', () => {
    const state = equip(createGame(twoRooms));
    stepGame(state, { ...idle, fire: true }, stepSeconds);
    advanceGame(state, {}, 1.5);
    expect(state.enemies.map((enemy) => enemy.kind)).toEqual(['nullPointer', 'nullPointer', 'nullPointer']);
    expect(state.stats).toMatchObject({ kills: 2, reverts: 1, reverted: 2, shots: 0 });
    expect(summarizeRun(state)).toMatchObject({ reverts: 1, reverted: 2 });
  });

  it('s’arrête aussi à une porte déjà ouverte', () => {
    const { grid } = createGame(twoRooms).level;
    const closed = findRoom(grid, { x: 1.5, y: 1.5 });
    for (const door of grid.locks.keys()) grid.cells[door] = 0;
    const open = findRoom(grid, { x: 1.5, y: 1.5 });
    expect(open.size).toBe(closed.size + 1);
    // Sur le seuil, les deux pièces sont concernées.
    expect(findRoom(grid, { x: 6.5, y: 1.5 }).size).toBeGreaterThan(open.size + 3);
  });

  it('atteint d’abord les plus proches', () => {
    const state = equip(createGame(createTestLevel('###############', '#>n..........n#', '###############')));
    stepGame(state, { ...idle, fire: true }, stepSeconds);
    advanceGame(state, {}, 0.3);
    expect(state.enemies).toHaveLength(1);
    advanceGame(state, {}, 1);
    expect(state.enemies).toHaveLength(0);
  });

  it('ne sert qu’une fois, puis rend la main à une autre arme', () => {
    const state = equip(createGame(createTestLevel('######', '#>..m#', '######')));
    stepGame(state, { ...idle, fire: true }, stepSeconds);
    advanceGame(state, {}, 1.5);
    expect(state).toMatchObject({ reverts: 0, revert: null, weapon: 'consoleLog', weapons: ['consoleLog'] });
  });

  it('garde sa charge quand il n’y a rien à annuler', () => {
    const state = equip(createGame(createTestLevel('####', '#>.#', '####')));
    advanceGame(state, { fire: true }, 0.5);
    expect(state.reverts).toBe(1);
    expect(eventsOf(state, 'revertRefused')).toHaveLength(1);
  });

  it('ne part pas tout seul : ni au ramassage, ni si la détente est déjà enfoncée', () => {
    const state = createGame(createTestLevel('########', '#>g...m#', '########'));
    for (const enemy of state.enemies) enemy.attackCooldown = 60;
    advanceGame(state, { forward: 1, fire: true }, 0.5);
    expect(state).toMatchObject({ weapon: 'consoleLog', reverts: 1 });
    stepGame(state, { ...idle, fire: true, weaponSlot: 2 }, stepSeconds);
    advanceGame(state, { fire: true }, 1);
    expect(state).toMatchObject({ weapon: 'gitRevert', reverts: 1 });
    advanceGame(state, {}, 0.1);
    advanceGame(state, { fire: true }, 0.1);
    expect(state.reverts).toBe(0);
  });
});
