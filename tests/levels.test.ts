import { describe, expect, it } from 'vitest';
import { createTextureMap } from '../src/render/textures';
import { isSolid, parseLevel, wallKinds } from '../src/world/grid';
import { microservices } from '../src/world/levels/microservices';

const levels = [microservices];

describe.each(levels)('niveau « $name »', (source) => {
  const { grid, pickups, spawns, start } = parseLevel(source);

  it('est entouré de murs', () => {
    for (let x = 0; x < grid.width; x += 1) {
      expect(isSolid(grid, x, 0) && isSolid(grid, x, grid.height - 1)).toBe(true);
    }
    for (let y = 0; y < grid.height; y += 1) {
      expect(isSolid(grid, 0, y) && isSolid(grid, grid.width - 1, y)).toBe(true);
    }
  });

  /** Cases accessibles à pied, avec les portes dont on a la clé. */
  const explore = (keys: readonly string[], from = start.position): Set<number> => {
    const reached = new Set<number>();
    const pending = [Math.floor(from.y) * grid.width + Math.floor(from.x)];
    for (let cell = pending.pop(); cell !== undefined; cell = pending.pop()) {
      const isWall = isSolid(grid, cell % grid.width, Math.floor(cell / grid.width));
      const lock = grid.locks.get(cell);
      const isOpen = !isWall || (lock !== undefined && keys.includes(lock));
      if (!isOpen || reached.has(cell)) continue;
      reached.add(cell);
      pending.push(cell + 1, cell - 1, cell + grid.width, cell - grid.width);
    }
    return reached;
  };
  const cellOf = ({ x, y }: { x: number; y: number }): number => Math.floor(y) * grid.width + Math.floor(x);
  const isBeside = (reached: Set<number>, cell: number): boolean =>
    [1, -1, grid.width, -grid.width].some((step) => reached.has(cell + step));

  it('se termine toujours : chaque clé, puis la sortie et tout le reste sont accessibles', () => {
    const keys: string[] = [];
    for (;;) {
      const reached = explore(keys);
      const found = pickups.find(
        ({ lock, position }) => lock !== undefined && !keys.includes(lock) && reached.has(cellOf(position)),
      );
      if (found?.lock === undefined) break;
      keys.push(found.lock);
    }
    expect(new Set(keys)).toEqual(new Set(grid.locks.values()));

    const reached = explore(keys);
    const isolated = [...grid.cells.keys()].filter((cell) => grid.cells[cell] === 0 && !reached.has(cell));
    expect(isolated).toEqual([]);
    const exits = [...grid.cells.keys()].filter((cell) => wallKinds[grid.cells[cell] ?? 0] === 'exit');
    expect(exits.some((cell) => isBeside(reached, cell))).toBe(true);
    // Sans clé, la sortie reste hors d'atteinte.
    expect(exits.some((cell) => isBeside(explore([]), cell))).toBe(false);
  });

  it('ne laisse aucun ennemi se téléporter à travers une porte fermée', () => {
    for (const { position, twin } of spawns) {
      if (twin !== null) expect(explore([], position).has(cellOf(twin))).toBe(true);
    }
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
    const locks = [{ door: '1', key: 'a', name: 'PROD' }];
    const withoutKey = { name: 'test', rows: ['#####', '#>1.#', '#####'], signs: {}, locks };
    expect(() => parseLevel(withoutKey)).toThrow(/la porte ou la clé « PROD »/);
  });
});
