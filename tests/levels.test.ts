import { describe, expect, it } from 'vitest';
import { createTextureMap } from '../src/render/textures';
import { isSolid, parseLevel } from '../src/world/grid';
import { microservices } from '../src/world/levels/microservices';

const levels = [microservices];

describe.each(levels)('niveau « $name »', (source) => {
  const { grid, start } = parseLevel(source);

  it('est entouré de murs', () => {
    for (let x = 0; x < grid.width; x += 1) {
      expect(isSolid(grid, x, 0) && isSolid(grid, x, grid.height - 1)).toBe(true);
    }
    for (let y = 0; y < grid.height; y += 1) {
      expect(isSolid(grid, 0, y) && isSolid(grid, grid.width - 1, y)).toBe(true);
    }
  });

  it('permet d’atteindre chaque case de sol depuis le départ', () => {
    const reached = new Set<string>();
    const pending = [[Math.floor(start.position.x), Math.floor(start.position.y)] as const];
    for (let cell = pending.pop(); cell !== undefined; cell = pending.pop()) {
      const [x, y] = cell;
      if (isSolid(grid, x, y) || reached.has(`${x},${y}`)) continue;
      reached.add(`${x},${y}`);
      pending.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
    }
    const isolated: string[] = [];
    for (let y = 0; y < grid.height; y += 1) {
      for (let x = 0; x < grid.width; x += 1) {
        if (!isSolid(grid, x, y) && !reached.has(`${x},${y}`)) isolated.push(`${x},${y}`);
      }
    }
    expect(isolated).toEqual([]);
  });

  it('a des panneaux affichables avec la petite police', () => {
    expect(() => createTextureMap(grid)).not.toThrow();
  });
});

describe('parseLevel', () => {
  it('refuse une carte irrégulière, sans départ ou avec un symbole inconnu', () => {
    const parse = (...rows: string[]) => () => parseLevel({ name: 'test', rows, signs: {} });
    expect(parse('####', '#>#', '####')).toThrow(/ligne 1/);
    expect(parse('###', '#.#', '###')).toThrow(/aucun départ/);
    expect(parse('###', '#?>', '###')).toThrow(/symbole inconnu/);
    expect(parse('#####', '#>c.#', '#####')).toThrow(/1 « c » pour 0 « d »/);
  });
});
