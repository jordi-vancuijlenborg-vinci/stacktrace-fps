import { describe, expect, it } from 'vitest';
import { firstDayLoadout, packLoadout, recordCrash } from '../src/game/loadout';
import { extendCareer, newCareer, profileIntern } from '../src/game/report';
import { createGame } from '../src/game/simulation';
import { text } from '../src/text/fr';
import { createTestLevel } from './helpers';

const level = createTestLevel('#####', '#>.n#', '#####');

describe('évaluation de stage', () => {
  it('additionne les niveaux, échecs compris', () => {
    const first = createGame(level, recordCrash(recordCrash(firstDayLoadout)));
    Object.assign(first.stats, { kills: 10, shots: 40, hits: 20 });
    first.time = 95.7;
    const second = createGame(level, packLoadout(first));
    Object.assign(second.stats, { kills: 5, shots: 10, hits: 10 });
    second.time = 60;
    expect(extendCareer(second.career, second)).toMatchObject({
      kills: 15,
      shots: 50,
      hits: 30,
      seconds: 155,
      crashes: 2,
      openBugs: 2,
    });
    expect(newCareer.kills).toBe(0);
  });

  it('retient le trait le plus marquant', () => {
    const usual = { ...newCareer, shots: 100, hits: 50, seconds: 400 };
    expect(profileIntern(usual)).toBe('forgettable');
    expect(profileIntern({ ...usual, seconds: 200 })).toBe('sprinter');
    expect(profileIntern({ ...usual, hits: 90 })).toBe('sharpshooter');
    expect(profileIntern({ ...usual, hits: 90, trapsTouched: 4 })).toBe('trespasser');
    expect(profileIntern({ ...usual, trapsTouched: 4, crashes: 5 })).toBe('stubborn');
  });

  it('tient dans l’écran, même avec des nombres énormes', () => {
    const huge = Object.fromEntries(Object.keys(newCareer).map((key) => [key, 9999])) as unknown as typeof newCareer;
    for (const career of [newCareer, huge]) {
      for (const profile of ['stubborn', 'trespasser', 'historian', 'sharpshooter', 'archivist', 'sprinter', 'forgettable'] as const) {
        const lines = text.evaluation.lines({ ...career }, profile);
        expect(lines.length).toBeLessThanOrEqual(10);
        for (const line of lines) expect(line.length).toBeLessThanOrEqual(80);
      }
    }
  });
});
