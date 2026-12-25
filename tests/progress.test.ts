import { describe, expect, it } from 'vitest';
import { balance } from '../src/config/balance';
import { firstDayLoadout, type Loadout } from '../src/game/loadout';
import { parseProgress } from '../src/game/progress';
import { newCareer } from '../src/game/report';

const loadout: Loadout = {
  health: 83,
  armor: 40,
  weapons: ['consoleLog', 'tryCatch', 'gitRevert'],
  weapon: 'tryCatch',
  ammo: 9,
  reverts: 1,
  career: { ...newCareer, kills: 24, seconds: 95, crashes: 2 },
};
const store = (...entries: unknown[]): string => JSON.stringify([firstDayLoadout, ...entries]);

describe('progression', () => {
  it('rend chaque niveau débloqué avec son équipement', () => {
    expect(parseProgress(store(loadout), 3)).toEqual([firstDayLoadout, loadout]);
  });

  it('repart du premier niveau si le contenu est absent ou cassé', () => {
    for (const stored of [null, '', '[', 'null', '42', '{}', '[]', store(null), store('niveau 2')]) {
      expect(parseProgress(stored, 3)).toEqual([firstDayLoadout]);
    }
  });

  it('ignore les niveaux qui n’existent pas, et ceux qui suivent un trou', () => {
    expect(parseProgress(store(loadout, loadout, loadout), 2)).toHaveLength(2);
    expect(parseProgress(store(null, loadout), 3)).toHaveLength(1);
  });

  it('ramène un équipement impossible à quelque chose de jouable', () => {
    const cheated = { health: -5, armor: 9000, weapons: ['bazooka', 'gitRevert'], weapon: 'bazooka', ammo: 'plein', reverts: 0 };
    expect(parseProgress(store(cheated), 2)[1]).toEqual({
      health: balance.player.minStartHealth,
      armor: balance.player.maxArmor,
      weapons: ['consoleLog'],
      weapon: 'consoleLog',
      ammo: 0,
      reverts: 0,
      career: newCareer,
    });
  });
});
