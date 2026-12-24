import { describe, expect, it } from 'vitest';
import { createEnemyModels } from '../src/render/sprites/enemyModels';
import { materials, type SpriteFrame } from '../src/render/sprites/painter';
import { createHealthModel } from '../src/render/sprites/pickupModels';

const models = Object.entries(createEnemyModels());

function countPixels(frame: SpriteFrame, material: number): number {
  return frame.materials.reduce((total, pixel) => total + (pixel === material ? 1 : 0), 0);
}

describe.each(models)('modèle %s', (_, model) => {
  it('a un corps et des yeux, et reste visible à toutes les tailles', () => {
    for (const frame of [...model.walk, model.attack]) {
      expect(countPixels(frame, materials.white)).toBeGreaterThan(40);
      for (let size: SpriteFrame | null = frame; size !== null; size = size.smaller) {
        const share = countPixels(size, materials.body) / size.materials.length;
        expect(share).toBeGreaterThan(0.15);
        expect(share).toBeLessThan(0.9);
      }
    }
  });

  it("bouge pendant la marche et change de pose pour l'attaque", () => {
    const [first, second] = model.walk;
    expect(first?.tones).not.toEqual(second?.tones);
    expect(first?.tones).not.toEqual(model.attack.tones);
  });
});

describe('croix de soin', () => {
  const frames = createHealthModel();
  const readWidth = (frame: SpriteFrame): number => {
    const columns = new Set<number>();
    frame.materials.forEach((material, index) => {
      if (material !== materials.none) columns.add(index % frame.size);
    });
    return columns.size;
  };

  it('tourne : large de face, étroite de profil, et la boucle se referme', () => {
    const widths = frames.map(readWidth);
    const profile = widths[frames.length / 2] ?? 0;
    expect(widths[0]).toBeGreaterThan(profile * 2);
    expect(Math.min(...widths)).toBe(profile);
    expect(Math.abs((widths.at(-1) ?? 0) - (widths[1] ?? 0))).toBeLessThanOrEqual(1);
  });
});
