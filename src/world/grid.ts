import type { Vector } from '../core/math';

/** Matière d'un mur. L'indice 0 est réservé au vide. */
export const wallKinds = ['empty', 'brick', 'server', 'panel', 'sign'] as const;
export type WallKind = (typeof wallKinds)[number];

export interface Grid {
  readonly width: number;
  readonly height: number;
  /** Indice dans `wallKinds` pour chaque case, ligne par ligne. */
  readonly cells: Uint8Array;
  /** Texte des panneaux, par indice de case. */
  readonly signs: ReadonlyMap<number, readonly string[]>;
}

export interface LevelSource {
  readonly name: string;
  /**
   * Carte en texte : `#` brique, `=` serveurs, `|` cloison, `.` sol,
   * `>` `<` `^` `v` départ du joueur et direction, lettre majuscule : panneau.
   */
  readonly rows: readonly string[];
  readonly signs: Readonly<Record<string, readonly string[]>>;
}

export interface Level {
  readonly name: string;
  readonly grid: Grid;
  readonly start: { readonly position: Vector; readonly angle: number };
}

const wallSymbols: Readonly<Record<string, WallKind>> = { '#': 'brick', '=': 'server', '|': 'panel' };
const startAngles: Readonly<Record<string, number>> = {
  '>': 0,
  v: Math.PI / 2,
  '<': Math.PI,
  '^': -Math.PI / 2,
};

export function parseLevel(source: LevelSource): Level {
  const height = source.rows.length;
  const width = source.rows[0]?.length ?? 0;
  const cells = new Uint8Array(width * height);
  const signs = new Map<number, readonly string[]>();
  let start: Level['start'] | undefined;

  source.rows.forEach((row, y) => {
    if (row.length !== width) {
      throw new Error(`${source.name} : ligne ${y} de ${row.length} cases, ${width} attendues`);
    }
    [...row].forEach((symbol, x) => {
      const index = y * width + x;
      const wall = wallSymbols[symbol];
      const sign = source.signs[symbol];
      const angle = startAngles[symbol];
      if (wall !== undefined) {
        cells[index] = wallKinds.indexOf(wall);
      } else if (sign !== undefined) {
        cells[index] = wallKinds.indexOf('sign');
        signs.set(index, sign);
      } else if (angle !== undefined) {
        if (start !== undefined) throw new Error(`${source.name} : plusieurs départs`);
        start = { position: { x: x + 0.5, y: y + 0.5 }, angle };
      } else if (symbol !== '.') {
        throw new Error(`${source.name} : symbole inconnu « ${symbol} » en ${x},${y}`);
      }
    });
  });

  if (start === undefined) throw new Error(`${source.name} : aucun départ`);
  return { name: source.name, grid: { width, height, cells, signs }, start };
}

/** Hors de la carte, tout est mur : un rayon ou un joueur ne peut pas en sortir. */
export function isSolid(grid: Grid, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= grid.width || y >= grid.height) return true;
  return grid.cells[y * grid.width + x] !== 0;
}

export function wallKindAt(grid: Grid, x: number, y: number): WallKind {
  if (x < 0 || y < 0 || x >= grid.width || y >= grid.height) return 'brick';
  return wallKinds[grid.cells[y * grid.width + x] ?? 0] ?? 'empty';
}
