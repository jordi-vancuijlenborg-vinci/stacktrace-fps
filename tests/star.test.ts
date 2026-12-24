import { describe, expect, it } from 'vitest';
import { balance } from '../src/config/balance';
import { createGame, takeEvents, type GameState } from '../src/game/simulation';
import { advanceGame, createTestLevel } from './helpers';

const { seconds, warningSeconds } = balance.star;
const { consoleLog } = balance.weapons;

/** Partie où le joueur vient de ramasser l'étoile. */
function withStar(...rows: string[]): GameState {
  const state = createGame(createTestLevel(...rows));
  state.pickups.push({ id: 99, kind: 'star', position: { ...state.player.position } });
  advanceGame(state, {}, 0.05);
  return state;
}

describe('étoile', () => {
  it('rend invincible, face aux bugs comme aux murs piégés', () => {
    const state = withStar('######', '#>m.%#', '######');
    advanceGame(state, { forward: 1 }, 5);
    expect(state.player.health).toBe(balance.player.health);
    expect(state.stats).toMatchObject({ damageTaken: 0, trapsTouched: 0 });
  });

  it('dure le temps prévu, puis le joueur redevient vulnérable', () => {
    const state = withStar('#####', '#>%##', '#####');
    advanceGame(state, { forward: 1 }, seconds - 0.2);
    expect(state.player.health).toBe(balance.player.health);
    advanceGame(state, { forward: 1 }, 0.5);
    expect(state.starTime).toBe(0);
    expect(state.player.health).toBeLessThan(balance.player.health);
    expect(takeEvents(state).filter(({ type }) => type === 'starEnded')).toHaveLength(1);
  });

  it('fait tirer l’arme toute seule, plus vite, sans compter dans la précision', () => {
    const state = withStar('########', '#>.....#', '########');
    takeEvents(state);
    advanceGame(state, {}, 3);
    const shots = takeEvents(state).filter(({ type }) => type === 'shotFired').length;
    expect(shots).toBeGreaterThan((3 / consoleLog.interval) * 1.8);
    expect(state.stats.shots).toBe(0);
  });

  it('ne dépense aucune munition, même quand il n’en reste plus', () => {
    const state = withStar('########', '#>....m#', '########');
    state.weapons.push('tryCatch');
    state.weapon = 'tryCatch';
    advanceGame(state, {}, 3);
    expect(state).toMatchObject({ ammo: 0, weapon: 'tryCatch' });
    expect(state.enemies).toHaveLength(0);
  });

  it('ne déclenche jamais un git revert', () => {
    const state = createGame(createTestLevel('########', '#>e..m.#', '########'));
    state.weapons.push('gitRevert');
    Object.assign(state, { weapon: 'gitRevert', reverts: 1 });
    advanceGame(state, { forward: 1 }, 0.6);
    expect(state.weapon).toBe('consoleLog');
    advanceGame(state, { weaponSlot: 2 }, 1);
    expect(state).toMatchObject({ weapon: 'gitRevert', reverts: 1 });
  });

  it('bat la mesure, et prévient avant la fin', () => {
    const state = withStar('####', '#>.#', '####');
    advanceGame(state, {}, seconds);
    const beats = takeEvents(state).filter((event) => event.type === 'starBeat');
    expect(beats.length).toBeCloseTo(seconds / balance.star.beatSeconds, -1);
    const warnings = beats.filter((beat) => beat.isEnding);
    expect(warnings.length).toBeCloseTo(warningSeconds / balance.star.beatSeconds, -1);
    expect(beats.map(({ beat }) => beat)).toEqual(beats.map((_, index) => index + 1));
  });
});
