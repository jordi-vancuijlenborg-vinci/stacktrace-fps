/** Matière d'un pixel : vide, corps teinté (rouge pour un bug, vert pour un soin) ou partie blanche (yeux, crocs, arme). */
export const materials = { none: 0, body: 1, white: 2 } as const;
export type Material = 1 | 2;

/** Image carrée en niveaux de lumière, avec des versions réduites pour l'affichage de loin. */
export interface SpriteFrame {
  readonly size: number;
  readonly tones: Float32Array;
  readonly materials: Uint8Array;
  readonly smaller: SpriteFrame | null;
}

export interface Point {
  x: number;
  y: number;
}

interface Style {
  /** Luminosité de la surface en pleine lumière. */
  tone?: number;
  material?: Material;
  /** Modifie la lumière selon la position sur la forme, de -1 à 1 sur chaque axe. */
  pattern?: (x: number, y: number) => number;
}

/**
 * Dessine des volumes éclairés dans une image. Repère : x de -1 (gauche) à 1 (droite),
 * y de 0 (sol) à 2 (haut).
 */
export interface Painter {
  ellipse(x: number, y: number, radiusX: number, radiusY: number, style?: Style): void;
  /** Membre articulé, qui s'affine du premier au dernier point. */
  limb(points: readonly Point[], startRadius: number, endRadius: number, style?: Style): void;
  /** Anneau en volume. Le centre reste vide. */
  ring(x: number, y: number, radius: number, thickness: number, style?: Style): void;
  /** Trapèze droit, en volume. */
  box(x: number, y: number, bottomHalf: number, topHalf: number, height: number, style?: Style): void;
  /** Aplat sans ombrage. */
  flat(x: number, y: number, radiusX: number, radiusY: number, tone: number, material?: Material): void;
  /** Applique une règle à chaque pixel : renvoyer null laisse le pixel inchangé. */
  each(rule: (x: number, y: number) => { tone: number; material: Material } | null): void;
  /** Décale chaque pixel : la règle donne la position à lire, ou null pour effacer. */
  warp(source: (x: number, y: number) => Point | null): void;
  /** Entoure la silhouette d'un contour noir, épais de `outline` pixels, puis prépare les versions réduites. */
  finish(outline?: number): SpriteFrame;
}

const light = { x: -0.42, y: 0.62, z: 0.66 };
/** Bord sombre des volumes, qui détache les formes superposées. */
const rimWidth = 0.3;

function shade(normalX: number, normalY: number, normalZ: number): number {
  const lambert = Math.max(0, normalX * light.x + normalY * light.y + normalZ * light.z);
  const rim = normalZ < rimWidth ? 0.35 + (0.65 * normalZ) / rimWidth : 1;
  return (0.2 + 0.8 * lambert) * rim;
}

export function createPainter(size: number): Painter {
  const tones = new Float32Array(size * size);
  const cells = new Uint8Array(size * size);

  const paint = (
    pixel: (x: number, y: number) => number | null,
    { material = materials.body }: Style,
  ): void => {
    for (let row = 0; row < size; row += 1) {
      const y = 2 - ((row + 0.5) / size) * 2;
      for (let column = 0; column < size; column += 1) {
        const tone = pixel(((column + 0.5) / size) * 2 - 1, y);
        if (tone === null) continue;
        tones[row * size + column] = Math.max(0, Math.min(1, tone));
        cells[row * size + column] = material;
      }
    }
  };

  return {
    ellipse(centerX, centerY, radiusX, radiusY, style = {}) {
      const { pattern, tone = 1 } = style;
      paint((x, y) => {
        const localX = (x - centerX) / radiusX;
        const localY = (y - centerY) / radiusY;
        const squared = localX * localX + localY * localY;
        if (squared > 1) return null;
        const lit = shade(localX, localY, Math.sqrt(1 - squared));
        return lit * tone * (pattern?.(localX, localY) ?? 1);
      }, style);
    },
    limb(points, startRadius, endRadius, style = {}) {
      const { tone = 1 } = style;
      const last = points.length - 1;
      points.slice(1).forEach((to, index) => {
        const from = points[index] ?? to;
        const lengthX = to.x - from.x;
        const lengthY = to.y - from.y;
        const lengthSquared = lengthX * lengthX + lengthY * lengthY || 1;
        paint((x, y) => {
          const along = ((x - from.x) * lengthX + (y - from.y) * lengthY) / lengthSquared;
          const position = Math.max(0, Math.min(1, along));
          const radius = startRadius + (endRadius - startRadius) * ((index + position) / last);
          const gapX = (x - from.x - lengthX * position) / radius;
          const gapY = (y - from.y - lengthY * position) / radius;
          const squared = gapX * gapX + gapY * gapY;
          return squared > 1 ? null : shade(gapX, gapY, Math.sqrt(1 - squared)) * tone;
        }, style);
      });
    },
    ring(centerX, centerY, radius, thickness, style = {}) {
      const { pattern, tone = 1 } = style;
      paint((x, y) => {
        const gapX = x - centerX;
        const gapY = y - centerY;
        const distance = Math.hypot(gapX, gapY) || 1e-6;
        const across = (distance - radius) / thickness;
        if (Math.abs(across) > 1) return null;
        const normalX = (gapX / distance) * across;
        const normalY = (gapY / distance) * across;
        const lit = shade(normalX, normalY, Math.sqrt(1 - across * across));
        return lit * tone * (pattern?.(gapX / radius, gapY / radius) ?? 1);
      }, style);
    },
    box(centerX, bottom, bottomHalf, topHalf, height, style = {}) {
      const { pattern, tone = 1 } = style;
      paint((x, y) => {
        const rise = (y - bottom) / height;
        if (rise < 0 || rise > 1) return null;
        const across = (x - centerX) / (bottomHalf + (topHalf - bottomHalf) * rise);
        if (Math.abs(across) > 1) return null;
        const border = 0.035;
        const halfWidth = bottomHalf + (topHalf - bottomHalf) * rise;
        if ((1 - Math.abs(across)) * halfWidth < border || (1 - rise) * height < border) return 0;
        const edge = across < -0.72 ? 1.35 : across > 0.72 ? 0.5 : 1 - across * 0.2;
        return tone * edge * (pattern?.(across, rise * 2 - 1) ?? 1);
      }, style);
    },
    flat(centerX, centerY, radiusX, radiusY, tone, material = materials.body) {
      paint((x, y) => {
        const localX = (x - centerX) / radiusX;
        const localY = (y - centerY) / radiusY;
        return localX * localX + localY * localY > 1 ? null : tone;
      }, { material });
    },
    each(rule) {
      for (let index = 0; index < cells.length; index += 1) {
        const x = (((index % size) + 0.5) / size) * 2 - 1;
        const y = 2 - ((Math.floor(index / size) + 0.5) / size) * 2;
        const pixel = rule(x, y);
        if (pixel === null) continue;
        tones[index] = Math.max(0, Math.min(1, pixel.tone));
        cells[index] = pixel.material;
      }
    },
    warp(source) {
      const oldTones = tones.slice();
      const oldCells = cells.slice();
      for (let index = 0; index < cells.length; index += 1) {
        const x = (((index % size) + 0.5) / size) * 2 - 1;
        const y = 2 - ((Math.floor(index / size) + 0.5) / size) * 2;
        const from = source(x, y);
        const column = from === null ? -1 : Math.floor(((from.x + 1) / 2) * size);
        const row = from === null ? -1 : Math.floor(((2 - from.y) / 2) * size);
        const isInside = column >= 0 && row >= 0 && column < size && row < size;
        cells[index] = isInside ? (oldCells[row * size + column] ?? 0) : 0;
        tones[index] = isInside ? (oldTones[row * size + column] ?? 0) : 0;
      }
    },
    finish(reach = Math.max(1, Math.round(size / 48))) {
      const outlined = cells.slice();
      cells.forEach((material, index) => {
        if (material === materials.none) return;
        const centerX = index % size;
        const centerY = Math.floor(index / size);
        for (let y = Math.max(0, centerY - reach); y <= Math.min(size - 1, centerY + reach); y += 1) {
          for (let x = Math.max(0, centerX - reach); x <= Math.min(size - 1, centerX + reach); x += 1) {
            if (cells[y * size + x] !== materials.none) continue;
            outlined[y * size + x] = material;
            tones[y * size + x] = 0;
          }
        }
      });
      return withSmallerVersions(size, tones, outlined);
    },
  };
}

/** Réduit l'image de moitié jusqu'à 8 pixels : de loin, les pattes fines restent visibles. */
function withSmallerVersions(size: number, tones: Float32Array, cells: Uint8Array): SpriteFrame {
  if (size <= 8 || size % 2 !== 0) return { size, tones, materials: cells, smaller: null };
  const half = size / 2;
  const halfTones = new Float32Array(half * half);
  const halfCells = new Uint8Array(half * half);
  for (let row = 0; row < half; row += 1) {
    for (let column = 0; column < half; column += 1) {
      let covered = 0;
      let white = 0;
      let total = 0;
      for (const offset of [0, 1, size, size + 1]) {
        const index = row * 2 * size + column * 2 + offset;
        const material = cells[index] ?? 0;
        if (material === materials.none) continue;
        covered += 1;
        if (material === materials.white) white += 1;
        total += tones[index] ?? 0;
      }
      if (covered < 2) continue;
      halfTones[row * half + column] = total / covered;
      halfCells[row * half + column] = white * 2 >= covered ? materials.white : materials.body;
    }
  }
  return { size, tones, materials: cells, smaller: withSmallerVersions(half, halfTones, halfCells) };
}
