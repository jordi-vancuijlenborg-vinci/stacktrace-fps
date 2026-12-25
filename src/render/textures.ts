import { text } from '../text/fr';
import { wallKindAt, type Grid, type WallKind } from '../world/grid';
import { tints, type Tint } from './cellBuffer';
import { pixelFontHeight, rasterizeText } from './pixelFont';

export interface Texture {
  readonly width: number;
  readonly height: number;
  /** Luminosité de 0 à 1. Une valeur négative désigne une diode qui clignote. */
  readonly pixels: Float32Array;
  /** Part de lumière propre, visible même de loin. */
  readonly glow: number;
  readonly tint: Tint;
}

const led = -1;

/** Hasard stable : la même entrée donne toujours la même valeur, entre 0 et 1. */
export function hashNoise(a: number, b: number, c = 0): number {
  let value = Math.imul(a + 374761, 668265263) ^ Math.imul(b + 1274126, 2147483647) ^ Math.imul(c + 97, 374761393);
  value = Math.imul(value ^ (value >>> 13), 1274126177);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
}

function createTexture(
  width: number,
  height: number,
  glow: number,
  pixelAt: (x: number, y: number) => number,
): Texture {
  const pixels = new Float32Array(width * height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) pixels[y * width + x] = pixelAt(x, y);
  }
  return { width, height, pixels, glow, tint: tints.gray };
}

const brick = createTexture(24, 24, 0, (x, y) => {
  const course = Math.floor(y / 4);
  const shifted = (x + (course % 2) * 6) % 24;
  if (y % 4 === 3 || shifted % 12 === 11) return 0.24;
  return 0.7 + hashNoise(Math.floor(shifted / 12), course) * 0.28;
});

const server = createTexture(24, 24, 0.12, (x, y) => {
  if (x === 0 || x === 23) return 0.85;
  if (y % 6 === 5) return 0.6;
  if (y % 6 === 2 && x >= 3 && x <= 9 && x % 2 === 1) return led;
  if (y % 6 >= 1 && y % 6 <= 3 && x >= 12 && x <= 20) return x % 2 === 0 ? 0.5 : 0.22;
  return 0.3;
});

const panel = createTexture(24, 24, 0, (x, y) => {
  if (y === 0 || y >= 22) return 0.9;
  if (x % 12 === 0) return 0.25;
  return y % 12 === 11 ? 0.38 : 0.58;
});

/** Dalles de béton brut, avec les trous laissés par le coffrage. */
const concrete = createTexture(48, 32, 0, (x, y) => {
  const slab = Math.floor(x / 24) + Math.floor(y / 16) * 2;
  const slabX = x % 24;
  const slabY = y % 16;
  if (slabX === 0 || slabY === 15) return 0.12;
  if ([4, 5, 18, 19].includes(slabX) && [3, 11].includes(slabY)) return 0.06;
  const tone = 0.52 + hashNoise(slab, 3) * 0.3;
  // L'eau a coulé des joints, il y a longtemps.
  const isStreak = hashNoise(Math.floor(x / 2), slab, 5) > 0.8 && slabY < 4 + hashNoise(x >> 1, slab) * 9;
  return isStreak ? tone * 0.62 : tone;
});

/** Rayonnages de classeurs : trois étages de dos plus ou moins alignés. */
const shelf = createTexture(36, 33, 0, (x, y) => {
  const level = Math.floor(y / 11);
  const rise = y % 11;
  if (rise === 10) return 0.95;
  const binder = Math.floor(x / 4);
  const variety = hashNoise(binder, level, 11);
  // Il manque un classeur de temps en temps. Personne ne l'a signalé.
  if (variety < 0.08 || x % 4 === 3 || rise < 1 + Math.floor(variety * 3)) return 0.05;
  if (rise >= 4 && rise <= 6 && x % 4 === 1) return 1;
  return 0.3 + hashNoise(binder, level, 23) * 0.4;
});

/** Vieux moniteurs : du texte sur l'écran, et un curseur qui clignote depuis 1998. */
const monitor = createTexture(24, 24, 0.22, (x, y) => {
  if (y >= 21 || x === 0 || x === 23) return 0.1;
  if (y >= 18) return x >= 14 && x <= 19 && y === 19 ? 0.95 : 0.42;
  if (x < 3 || x > 20 || y < 2 || y > 15) return 0.62;
  if (x === 3 || x === 20 || y === 2 || y === 15) return 0.05;
  const line = y - 4;
  if (line % 2 !== 0 || line > 8) return 0.1;
  if (line === 8) return x >= 5 && x <= 6 ? led : 0.1;
  return x >= 5 && x < 8 + hashNoise(line, 4) * 11 && hashNoise(x, line, 2) > 0.18 ? 0.85 : 0.1;
});

/** Cartons d'archives, empilés par deux et scotchés à la hâte. */
const crate = createTexture(24, 24, 0, (x, y) => {
  const rise = y % 12;
  const isUpper = y < 12;
  if (rise === 11 || x === 0) return 0.1;
  if (x >= 11 && x <= 13 && rise < 5) return 0.95;
  const isLabel = isUpper ? x >= 3 && x <= 9 && rise >= 6 && rise <= 9 : x >= 14 && x <= 20 && rise >= 6 && rise <= 9;
  if (isLabel) return rise === 7 && x % 7 !== 0 ? 0.25 : 0.9;
  return (isUpper ? 0.44 : 0.52) + (rise === 0 ? 0.2 : 0);
});

/** Une feuille de calcul grandeur nature. Certaines cellules sont remplies, aucune n'est juste. */
const sheet = createTexture(40, 32, 0.16, (x, y) => {
  const column = Math.floor(x / 8);
  const row = Math.floor(y / 4);
  if (x % 8 === 0 || y % 4 === 0) return 0.5;
  if (row === 0) return 0.72;
  const filling = hashNoise(column, row, 7);
  if (filling > 0.88) return 0.42;
  return y % 4 === 2 && filling > 0.3 && x % 8 >= 7 - Math.floor(filling * 6) && x % 8 !== 7 ? 0.9 : 0.05;
});

const maxSignWidth = 40;

/**
 * Le panneau s'ajuste à son texte : plus le mot est court, plus il se lit de loin.
 * `background` donne la luminosité du fond, sans le texte.
 */
export function createSignTexture(
  lines: readonly string[],
  background: (x: number, y: number) => number = () => 0,
): Texture {
  const rasterized = lines.map(rasterizeText);
  const lineStep = pixelFontHeight + 2;
  const width = Math.max(...rasterized.map((rows) => rows[0]?.length ?? 0)) + 6;
  const height = lines.length * lineStep - 2 + 8;
  if (width > maxSignWidth) throw new Error(`Panneau trop large : « ${lines.join(' ')} »`);
  const isLit = (x: number, y: number): boolean => {
    const line = Math.floor((y - 4) / lineStep);
    const row = rasterized[line]?.[y - 4 - line * lineStep];
    if (row === undefined) return false;
    return row[x - Math.floor((width - row.length) / 2)] === '1';
  };
  return createTexture(width, height, 0.4, (x, y) => {
    if (x === 0 || x === width - 1 || y === 0 || y === height - 1) return 0.55;
    if (isLit(x, y)) return 1;
    // Un liseré noir autour des lettres les détache du fond.
    const isBeside = [-1, 0, 1].some((stepX) => [-1, 0, 1].some((stepY) => isLit(x + stepX, y + stepY)));
    return isBeside ? 0 : background(x, y);
  });
}

/** Rideau métallique, à lames horizontales. */
const createDoorTexture = (lock: string): Texture =>
  createSignTexture([...text.walls.door, lock], (_, y) => (y % 3 === 0 ? 0.62 : 0.3));
/** Rayures de chantier. Le rouge signale le danger, comme pour les bugs. */
const createTrapTexture = (): Texture => ({
  ...createSignTexture(text.walls.trap, (x, y) => ((x + y) % 8 < 4 ? 0.5 : 0.08)),
  tint: tints.red,
});
const createExitTexture = (lines: readonly string[]): Texture => ({
  ...createSignTexture(lines, (x, y) => ((x + y) % 2 === 0 ? 0.35 : 0)),
  glow: 0.85,
});

const plainTextures: Readonly<Record<Exclude<WallKind, 'sign' | 'door' | 'trap' | 'exit'>, Texture>> = {
  empty: brick,
  brick,
  server,
  panel,
  concrete,
  shelf,
  monitor,
  crate,
  sheet,
};

/** Associe une texture à chaque case de la carte, une fois pour toutes. */
export function createTextureMap(grid: Grid): Texture[] {
  const trap = createTrapTexture();
  return Array.from(grid.cells, (_, index) => {
    const kind = wallKindAt(grid, index % grid.width, Math.floor(index / grid.width));
    switch (kind) {
      case 'sign':
        return createSignTexture(grid.signs.get(index) ?? []);
      case 'door':
        return createDoorTexture(grid.locks.get(index) ?? '');
      case 'trap':
        return trap;
      case 'exit':
        return createExitTexture(grid.signs.get(index) ?? text.walls.exit);
      default:
        return plainTextures[kind];
    }
  });
}

/** `u` et `v` vont de 0 à 1. `seed` différencie les diodes d'un mur à l'autre. */
export function sampleTexture(texture: Texture, u: number, v: number, time: number, seed: number): number {
  const x = Math.min(texture.width - 1, Math.floor(u * texture.width));
  const y = Math.min(texture.height - 1, Math.floor(v * texture.height));
  const pixel = texture.pixels[y * texture.width + x] ?? 0;
  if (pixel >= 0) return pixel;
  const rhythm = 1.5 + hashNoise(x, y, seed) * 5;
  return hashNoise(x + seed * 31, y, Math.floor(time * rhythm)) > 0.45 ? 1 : 0.12;
}
