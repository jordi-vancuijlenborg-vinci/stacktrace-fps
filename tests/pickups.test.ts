import { describe, expect, it } from 'vitest';
import { balance } from '../src/config/balance';
import { damageEnemy } from '../src/game/damage';
import { createGame, takeEvents } from '../src/game/simulation';
import { advanceGame, createTestLevel } from './helpers';

const { amount, dropProgress } = balance.pickups.health;
const noPush = { x: 0, y: 0 };

describe('soins', () => {
  it('rend de la vie en passant dessus, une seule fois', () => {
    const state = createGame(createTestLevel('#######', '#>.+..#', '#######'));
    state.player.health = 40;
    advanceGame(state, { forward: 1 }, 1);
    expect(state.player.health).toBe(40 + amount);
    expect(state.pickups).toEqual([]);
    expect(takeEvents(state).filter((event) => event.type === 'pickupTaken')).toHaveLength(1);
  });

  it('ne dépasse jamais la vie maximale', () => {
    const state = createGame(createTestLevel('####', '#>+#', '####'));
    state.player.health = balance.player.health - 5;
    advanceGame(state, { forward: 1 }, 0.5);
    expect(state.player.health).toBe(balance.player.health);
    expect(takeEvents(state)).toContainEqual(expect.objectContaining({ type: 'pickupTaken', amount: 5 }));
  });

  it('reste au sol si le joueur est en pleine forme, et ne gâche pas deux soins à la fois', () => {
    const state = createGame(createTestLevel('######', '#>++.#', '######'));
    advanceGame(state, { forward: 1 }, 1);
    expect(state.pickups).toHaveLength(2);
    state.player.health = balance.player.health - 1;
    advanceGame(state, { forward: -1 }, 1);
    expect(state.pickups).toHaveLength(1);
  });

  it('tombe à intervalle régulier, là où le bug est corrigé', () => {
    const needed = Math.round(1 / dropProgress.nullPointer);
    const corridor = `#>#${'n'.repeat(needed * 2)}#`;
    const wall = '#'.repeat(corridor.length);
    const state = createGame(createTestLevel(wall, corridor, wall));
    const [...enemies] = state.enemies;
    enemies.forEach((enemy, index) => {
      damageEnemy(state, enemy, 999, noPush);
      expect(state.pickups).toHaveLength(Math.floor((index + 1) / needed));
    });
    expect(state.pickups[0]?.position).toEqual(enemies[needed - 1]?.position);
    expect(new Set(state.pickups.map((pickup) => pickup.id)).size).toBe(2);
  });
});
