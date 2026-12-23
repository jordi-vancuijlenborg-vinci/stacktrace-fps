import { wallKindAt, type Grid, type WallKind } from '../world/grid';
import { pixelFontHeight, rasterizeText } from './pixelFont';

export interface Texture {
  readonly width: number;
  readonly height: number;
  /** Luminosité de 0 à 1. Une valeur négative désigne une diode qui clignote. */
  readonly pixels: Float32Array;
  /** Part de lumière propre, visible même de loin. */
  readonly glow: number;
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
  return { width, height, pixels, glow };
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

const maxSignWidth = 40;

/** Le panneau s'ajuste à son texte : plus le mot est court, plus il se lit de loin. */
export function createSignTexture(lines: readonly string[]): Texture {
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
    return isLit(x, y) ? 1 : 0;
  });
}

const textureByKind: Readonly<Record<Exclude<WallKind, 'sign'>, Texture>> = {
  empty: brick,
  brick,
  server,
  panel,
};

/** Associe une texture à chaque case de la carte, une fois pour toutes. */
export function createTextureMap(grid: Grid): Texture[] {
  return Array.from(grid.cells, (_, index) => {
    const kind = wallKindAt(grid, index % grid.width, Math.floor(index / grid.width));
    return kind === 'sign' ? createSignTexture(grid.signs.get(index) ?? []) : textureByKind[kind];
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
