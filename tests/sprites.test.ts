import { describe, expect, it } from 'vitest';
import { createEnemyModels } from '../src/render/sprites/enemyModels';
import { materials, type SpriteFrame } from '../src/render/sprites/painter';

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
