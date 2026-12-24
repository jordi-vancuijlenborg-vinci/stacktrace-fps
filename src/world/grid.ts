import type { Vector } from '../core/math';
import type { EnemyKind } from '../game/enemies/types';
import type { PickupKind } from '../game/pickups';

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
   * `>` `<` `^` `v` départ du joueur et direction, lettre majuscule : panneau,
   * `n` NullPointerException, `s` StackOverflowError, `m` MemoryLeak,
   * `c` ConcurrentModificationException et `d` sa seconde position, dans l'ordre de lecture,
   * `+` soin.
   */
  readonly rows: readonly string[];
  readonly signs: Readonly<Record<string, readonly string[]>>;
}

export interface Level {
  readonly name: string;
  readonly grid: Grid;
  readonly start: { readonly position: Vector; readonly angle: number };
  readonly spawns: readonly EnemySpawn[];
  readonly pickups: readonly { readonly kind: PickupKind; readonly position: Vector }[];
}

export interface EnemySpawn {
  readonly kind: EnemyKind;
  readonly position: Vector;
  /** Seconde position, pour l'ennemi qui se téléporte. */
  readonly twin: Vector | null;
}

const wallSymbols: Readonly<Record<string, WallKind>> = { '#': 'brick', '=': 'server', '|': 'panel' };
const enemySymbols: Readonly<Record<string, EnemyKind>> = {
  n: 'nullPointer',
  s: 'stackOverflow',
  m: 'memoryLeak',
  c: 'concurrentModification',
};
const twinSymbol = 'd';
const pickupSymbols: Readonly<Record<string, PickupKind>> = { '+': 'health' };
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
  const enemies: { kind: EnemyKind; position: Vector }[] = [];
  const twins: Vector[] = [];
  const pickups: { kind: PickupKind; position: Vector }[] = [];

  source.rows.forEach((row, y) => {
    if (row.length !== width) {
      throw new Error(`${source.name} : ligne ${y} de ${row.length} cases, ${width} attendues`);
    }
    [...row].forEach((symbol, x) => {
      const index = y * width + x;
      const wall = wallSymbols[symbol];
      const sign = source.signs[symbol];
      const angle = startAngles[symbol];
      const enemy = enemySymbols[symbol];
      const pickup = pickupSymbols[symbol];
      const position = { x: x + 0.5, y: y + 0.5 };
      if (wall !== undefined) {
        cells[index] = wallKinds.indexOf(wall);
      } else if (sign !== undefined) {
        cells[index] = wallKinds.indexOf('sign');
        signs.set(index, sign);
      } else if (angle !== undefined) {
        if (start !== undefined) throw new Error(`${source.name} : plusieurs départs`);
        start = { position, angle };
      } else if (enemy !== undefined) {
        enemies.push({ kind: enemy, position });
      } else if (symbol === twinSymbol) {
        twins.push(position);
      } else if (pickup !== undefined) {
        pickups.push({ kind: pickup, position });
      } else if (symbol !== '.') {
        throw new Error(`${source.name} : symbole inconnu « ${symbol} » en ${x},${y}`);
      }
    });
  });

  if (start === undefined) throw new Error(`${source.name} : aucun départ`);
  const teleporters = enemies.filter((enemy) => enemy.kind === 'concurrentModification');
  if (teleporters.length !== twins.length) {
    throw new Error(`${source.name} : ${teleporters.length} « c » pour ${twins.length} « d »`);
  }
  const spawns = enemies.map((enemy) => ({
    ...enemy,
    twin: twins[teleporters.indexOf(enemy)] ?? null,
  }));
  return { name: source.name, grid: { width, height, cells, signs }, start, spawns, pickups };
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
