import type { Vector } from '../core/math';
import type { EnemyKind } from '../game/enemies/types';
import type { PickupKind } from '../game/pickups';

/** Matière d'un mur. L'indice 0 est réservé au vide. */
export const wallKinds = ['empty', 'brick', 'server', 'panel', 'sign', 'door', 'trap', 'exit', 'concrete', 'shelf', 'monitor', 'crate', 'sheet'] as const;
export type WallKind = (typeof wallKinds)[number];

export interface Grid {
  readonly width: number;
  readonly height: number;
  /** Indice dans `wallKinds` pour chaque case, ligne par ligne. */
  readonly cells: Uint8Array;
  /** Texte des panneaux et de la sortie, par indice de case. */
  readonly signs: ReadonlyMap<number, readonly string[]>;
  /** Nom de la clé demandée par chaque porte, par indice de case. */
  readonly locks: ReadonlyMap<number, string>;
}

export interface LevelSource {
  readonly name: string;
  /**
   * Carte en texte : `#` brique, `&` béton, `=` serveurs, `|` cloison, `$` classeurs,
   * `[` écrans cathodiques, `]` cartons, `:` feuille de calcul, `.` sol,
   * `>` `<` `^` `v` départ du joueur et direction, lettre majuscule : panneau,
   * `n` NullPointerException, `s` StackOverflowError, `m` MemoryLeak,
   * `c` ConcurrentModificationException et `d` sa seconde position, dans l'ordre de lecture,
   * `x` le boss,
   * `+` soin, `p` documentation périmée, `j` documentation à jour, `w` fusil, `*` munitions,
   * `g` git revert, `e` étoile,
   * `%` mur piégé, `@` sortie.
   */
  readonly rows: readonly string[];
  readonly signs: Readonly<Record<string, readonly string[]>>;
  /** Au sous-sol, les néons sont rares et fatigués. */
  readonly isCellar?: boolean;
  /** Texte du mur de sortie. */
  readonly exit?: readonly string[];
  /** Portes : symbole de la porte, symbole de sa clé, et nom affiché en capitales. */
  readonly locks?: readonly { readonly door: string; readonly key: string; readonly name: string }[];
}

export interface Level {
  readonly name: string;
  readonly isCellar: boolean;
  readonly grid: Grid;
  readonly start: { readonly position: Vector; readonly angle: number };
  readonly spawns: readonly EnemySpawn[];
  readonly pickups: readonly LevelPickup[];
}

export interface LevelPickup {
  readonly kind: PickupKind;
  readonly position: Vector;
  /** Porte ouverte par cette clé. */
  readonly lock?: string;
}

export interface EnemySpawn {
  readonly kind: EnemyKind;
  readonly position: Vector;
  /** Seconde position, pour l'ennemi qui se téléporte. */
  readonly twin: Vector | null;
}

const wallSymbols: Readonly<Record<string, WallKind>> = {
  '#': 'brick',
  '=': 'server',
  '|': 'panel',
  '%': 'trap',
  '@': 'exit',
  '&': 'concrete',
  $: 'shelf',
  '[': 'monitor',
  ']': 'crate',
  ':': 'sheet',
};
const enemySymbols: Readonly<Record<string, EnemyKind>> = {
  n: 'nullPointer',
  s: 'stackOverflow',
  m: 'memoryLeak',
  c: 'concurrentModification',
  x: 'budget',
};
const twinSymbol = 'd';
const pickupSymbols: Readonly<Record<string, PickupKind>> = {
  '+': 'health',
  p: 'outdatedDoc',
  j: 'freshDoc',
  w: 'tryCatch',
  '*': 'ammo',
  g: 'gitRevert',
  e: 'star',
};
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
  const locks = new Map<number, string>();
  const doors = source.locks ?? [];
  let start: Level['start'] | undefined;
  const enemies: { kind: EnemyKind; position: Vector }[] = [];
  const twins: Vector[] = [];
  const pickups: LevelPickup[] = [];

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
      const door = doors.find((lock) => lock.door === symbol);
      const key = doors.find((lock) => lock.key === symbol);
      const position = { x: x + 0.5, y: y + 0.5 };
      if (wall !== undefined) {
        cells[index] = wallKinds.indexOf(wall);
        if (wall === 'exit' && source.exit !== undefined) signs.set(index, source.exit);
      } else if (sign !== undefined) {
        cells[index] = wallKinds.indexOf('sign');
        signs.set(index, sign);
      } else if (door !== undefined) {
        cells[index] = wallKinds.indexOf('door');
        locks.set(index, door.name);
      } else if (key !== undefined) {
        pickups.push({ kind: 'key', position, lock: key.name });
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
  for (const { name } of doors) {
    const hasDoor = [...locks.values()].includes(name);
    if (!hasDoor || !pickups.some((pickup) => pickup.lock === name)) {
      throw new Error(`${source.name} : il manque la porte ou la clé « ${name} »`);
    }
  }
  const teleporters = enemies.filter((enemy) => enemy.kind === 'concurrentModification');
  if (teleporters.length !== twins.length) {
    throw new Error(`${source.name} : ${teleporters.length} « c » pour ${twins.length} « d »`);
  }
  const spawns = enemies.map((enemy) => ({
    ...enemy,
    twin: twins[teleporters.indexOf(enemy)] ?? null,
  }));
  const grid = { width, height, cells, signs, locks };
  return { name: source.name, isCellar: source.isCellar === true, grid, start, spawns, pickups };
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
