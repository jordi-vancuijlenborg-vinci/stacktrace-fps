import { describe, expect, it } from 'vitest';
import { balance } from '../src/config/balance';
import { firstDayLoadout, packLoadout } from '../src/game/loadout';
import { createGame } from '../src/game/simulation';
import { advanceGame, createTestLevel } from './helpers';

const { minStartHealth } = balance.player;
const { ammoPerBox, maxAmmo, startAmmo } = balance.weapons.tryCatch;
const room = ['#####', '#>..#', '#####'];

describe('équipement conservé', () => {
  it('passe au niveau suivant, sans les clés', () => {
    const state = createGame(createTestLevel(...room));
    state.weapons.push('tryCatch');
    Object.assign(state, { weapon: 'tryCatch', ammo: 9, keys: ['PROD'] });
    Object.assign(state.player, { health: 83, armor: 40 });
    const next = createGame(createTestLevel(...room), packLoadout(state));
    expect(next).toMatchObject({ weapon: 'tryCatch', weapons: ['consoleLog', 'tryCatch'], ammo: 9, keys: [] });
    expect(next.player).toMatchObject({ health: 83, armor: 40 });
  });

  it('garantit une vie minimale au début du niveau', () => {
    const state = createGame(createTestLevel(...room));
    state.player.health = 1;
    expect(packLoadout(state).health).toBe(minStartHealth);
  });

  it('n’emporte pas un git revert déjà utilisé, même si la vague avance encore', () => {
    const state = createGame(createTestLevel('#####', '#>.m#', '#####'));
    state.weapons.push('gitRevert');
    Object.assign(state, { weapon: 'gitRevert', reverts: 1 });
    advanceGame(state, { fire: true }, 0.05);
    expect(state.revert).not.toBeNull();
    expect(packLoadout(state)).toMatchObject({ weapon: 'consoleLog', weapons: ['consoleLog'], reverts: 0 });
  });

  it('n’est pas modifié par la partie : recommencer rend le même équipement', () => {
    const state = createGame(createTestLevel('#####', '#>w.#', '#####'));
    const loadout = packLoadout(state);
    advanceGame(state, { forward: 1 }, 1);
    expect(state.weapons).toContain('tryCatch');
    expect(loadout.weapons).toEqual(['consoleLog']);
    expect(firstDayLoadout.weapons).toEqual(['consoleLog']);
  });

  it('transforme un second fusil en munitions, dans la limite de la réserve', () => {
    const state = createGame(createTestLevel('######', '#>w.w#', '######'));
    advanceGame(state, { forward: 1 }, 1.5);
    expect(state.weapons).toEqual(['consoleLog', 'tryCatch']);
    expect(state.ammo).toBe(startAmmo * 2);

    const full = createGame(createTestLevel('#####', '#>w*#', '#####'));
    full.weapons.push('tryCatch');
    full.ammo = maxAmmo - ammoPerBox;
    advanceGame(full, { forward: 1 }, 1);
    expect(full.ammo).toBe(maxAmmo);
    expect(full.pickups).toHaveLength(1);
  });
});
