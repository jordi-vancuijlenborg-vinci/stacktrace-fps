import { describe, expect, it } from 'vitest';
import { castRay, createRayHit } from '../src/world/raycast';
import { createTestLevel } from './helpers';

const { grid } = createTestLevel(
  '#######',
  '#.....#',
  '#..>..#',
  '#.....#',
  '#######',
);
const cast = (x: number, y: number, directionX: number, directionY: number) =>
  castRay(grid, x, y, directionX, directionY, createRayHit());

describe('castRay', () => {
  it('mesure la distance exacte dans les quatre directions', () => {
    expect(cast(3.5, 2.5, 1, 0)).toMatchObject({ distance: 2.5, cellX: 6, cellY: 2, side: 'x' });
    expect(cast(3.5, 2.5, -1, 0)).toMatchObject({ distance: 2.5, cellX: 0, cellY: 2, side: 'x' });
    expect(cast(3.5, 2.5, 0, 1)).toMatchObject({ distance: 1.5, cellX: 3, cellY: 4, side: 'y' });
    expect(cast(3.5, 2.5, 0, -1)).toMatchObject({ distance: 1.5, cellX: 3, cellY: 0, side: 'y' });
  });

  it('touche le bon mur en diagonale', () => {
    const hit = cast(3.5, 2.5, Math.SQRT1_2, Math.SQRT1_2);
    expect(hit.side).toBe('y');
    expect(hit.distance).toBeCloseTo(1.5 * Math.SQRT2);
  });

  it('donne une distance perpendiculaire constante devant un mur plat', () => {
    for (const planeOffset of [-0.4, -0.1, 0, 0.25, 0.4]) {
      expect(cast(3.5, 2.5, 1, planeOffset).distance).toBeCloseTo(2.5);
    }
  });

  it('oriente la texture de gauche à droite sur chaque face', () => {
    // La droite de l'observateur est au sud quand il regarde l'est, au nord quand il regarde l'ouest.
    expect(cast(3.5, 2.25, 1, 0).offset).toBeCloseTo(0.25);
    expect(cast(3.5, 2.25, -1, 0).offset).toBeCloseTo(0.75);
    expect(cast(3.25, 2.5, 0, 1).offset).toBeCloseTo(0.75);
    expect(cast(3.25, 2.5, 0, -1).offset).toBeCloseTo(0.25);
  });

  it("ne traverse jamais un mur, quel que soit l'angle", () => {
    for (let step = 0; step < 720; step += 1) {
      const angle = (step / 720) * Math.PI * 2;
      const { distance } = cast(3.5, 2.5, Math.cos(angle), Math.sin(angle));
      const endX = 3.5 + Math.cos(angle) * distance;
      const endY = 2.5 + Math.sin(angle) * distance;
      const onWall = [endX - 1, endX - 6, endY - 1, endY - 4].some((gap) => Math.abs(gap) < 1e-9);
      expect(onWall).toBe(true);
    }
  });

  it('se termine même avec une direction nulle', () => {
    expect(cast(3.5, 2.5, 0, 0).distance).toBe(0);
  });
});
