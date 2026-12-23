import { describe, expect, it } from 'vitest';
import { moveWithCollisions, overlapsWall } from '../src/world/collision';
import { createTestLevel } from './helpers';

const { grid } = createTestLevel(
  '#######',
  '#.....#',
  '#..#..#',
  '#.>...#',
  '#######',
);
const radius = 0.24;

describe('moveWithCollisions', () => {
  it('laisse passer un déplacement libre', () => {
    const end = moveWithCollisions(grid, { x: 2.5, y: 3.5 }, 1, 0, radius);
    expect(end.x).toBeCloseTo(3.5);
    expect(end.y).toBeCloseTo(3.5);
  });

  it("s'arrête au contact du mur", () => {
    const end = moveWithCollisions(grid, { x: 5.5, y: 1.5 }, 3, 0, radius);
    expect(end.x).toBeCloseTo(6 - radius);
    expect(end.y).toBeCloseTo(1.5);
  });

  it('glisse le long du mur en diagonale', () => {
    const end = moveWithCollisions(grid, { x: 1.5, y: 1.3 }, 2, -1, radius);
    expect(end.x).toBeCloseTo(3.5);
    expect(end.y).toBeCloseTo(1 + radius);
  });

  it('ne traverse pas un mur à très grande vitesse', () => {
    const end = moveWithCollisions(grid, { x: 1.5, y: 2.5 }, 50, 0, radius);
    expect(end.x).toBeCloseTo(3 - radius);
  });

  it('contourne un coin au lieu de rester bloqué dessus', () => {
    // Le pilier occupe la case 3,2. Le joueur frôle son coin haut gauche.
    const end = moveWithCollisions(grid, { x: 2.5, y: 1.9 }, 1.5, 0, radius);
    expect(end.x).toBeGreaterThan(3.5);
    expect(end.y).toBeLessThanOrEqual(2 - radius + 1e-9);
  });

  it('ne finit jamais dans un mur après une longue marche aléatoire', () => {
    let seed = 42;
    const nextRandom = (): number => {
      seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
    let position = { x: 2.5, y: 3.5 };
    for (let step = 0; step < 20000; step += 1) {
      const angle = nextRandom() * Math.PI * 2;
      const length = nextRandom() * 0.6;
      position = moveWithCollisions(grid, position, Math.cos(angle) * length, Math.sin(angle) * length, radius);
      if (overlapsWall(grid, position, radius - 1e-4)) {
        throw new Error(`dans un mur au pas ${step} : ${position.x}, ${position.y}`);
      }
    }
  });
});
