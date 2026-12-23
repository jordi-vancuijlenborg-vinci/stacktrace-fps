import { describe, expect, it } from 'vitest';
import { display, type Precision } from '../src/config/display';
import { nextPrecision, parseSettings } from '../src/core/settings';

describe('réglages', () => {
  it('relit une précision enregistrée', () => {
    expect(parseSettings('{"precision":"low"}').precision).toBe('low');
  });

  it('revient au réglage par défaut si le contenu est absent, cassé ou inconnu', () => {
    for (const stored of [null, '', '{', 'null', '42', '{"precision":"8K"}', '{"precision":3}']) {
      expect(parseSettings(stored).precision).toBe(display.defaultPrecision);
    }
  });

  it('passe par toutes les précisions avant de revenir au départ', () => {
    const count = Object.keys(display.precisionColumns).length;
    const seen = new Set([display.defaultPrecision as string]);
    let current: Precision = display.defaultPrecision;
    for (let step = 0; step < count; step += 1) seen.add((current = nextPrecision(current)));
    expect(seen.size).toBe(count);
    expect(current).toBe(display.defaultPrecision);
  });
});
