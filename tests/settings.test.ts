import { describe, expect, it } from 'vitest';
import { display, type Precision } from '../src/config/display';
import { audibleVolume, changeVolume, nextPrecision, parseSettings } from '../src/core/settings';

describe('réglages', () => {
  it('relit une précision enregistrée', () => {
    expect(parseSettings('{"precision":"low"}').precision).toBe('low');
  });

  it('revient au réglage par défaut si le contenu est absent, cassé ou inconnu', () => {
    for (const stored of [null, '', '{', 'null', '42', '{"precision":"8K"}', '{"precision":3}']) {
      expect(parseSettings(stored).precision).toBe(display.defaultPrecision);
    }
  });

  it('relit le volume et ignore une valeur hors limites', () => {
    expect(parseSettings('{"volume":35,"isMuted":true}')).toMatchObject({ volume: 35, isMuted: true });
    const { volume } = parseSettings(null);
    for (const stored of ['{"volume":0}', '{"volume":-5}', '{"volume":250}', '{"volume":"fort"}']) {
      expect(parseSettings(stored).volume).toBe(volume);
    }
  });

  it('coupe le son à zéro, puis rend le volume précédent', () => {
    const settings = parseSettings('{"volume":60}');
    changeVolume(settings, 0);
    expect(settings).toMatchObject({ volume: 60, isMuted: true });
    expect(audibleVolume(settings)).toBe(0);
    settings.isMuted = false;
    expect(audibleVolume(settings)).toBe(60);
    settings.isMuted = true;
    changeVolume(settings, 25);
    expect(audibleVolume(settings)).toBe(25);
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
