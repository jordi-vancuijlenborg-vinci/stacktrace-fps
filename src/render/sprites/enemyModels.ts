import type { EnemyKind } from '../../game/enemies/types';
import { createBudgetModel } from './budgetModel';
import { createPainter, materials, type Painter, type SpriteFrame } from './painter';

export interface EnemyModel {
  /** Boucle de marche. */
  readonly walk: readonly SpriteFrame[];
  readonly attack: SpriteFrame;
}

/** `phase` va de 0 à 2π sur une boucle de marche. `bite` vaut 1 pendant une attaque, 0 sinon. */
type Drawing = (painter: Painter, phase: number, bite: number) => void;

const frameSize = 64;
const walkFrames = 6;
const { white } = materials;
const sides = [-1, 1] as const;

function drawEye(painter: Painter, x: number, y: number, radius: number, pupilX = 0, pupilY = -0.2): void {
  painter.flat(x, y, radius * 1.35, radius * 1.35, 0);
  painter.flat(x, y, radius, radius, 1, white);
  painter.flat(x + pupilX * radius, y + pupilY * radius, radius * 0.42, radius * 0.5, 0);
}

function drawFangs(painter: Painter, x: number, y: number, width: number, count: number, length: number): void {
  for (let index = 0; index < count; index += 1) {
    const fangX = x + ((index + 0.5) / count - 0.5) * width;
    const radius = (width / count) * 0.42;
    painter.limb([{ x: fangX, y }, { x: fangX, y: y - length }], radius, radius * 0.25, { material: white });
  }
}

/** Une guêpe creuse : un trou à la place du corps, des orbites vides et un dard en forme de pointeur. */
const drawNullPointer: Drawing = (painter, phase, bite) => {
  const hover = Math.sin(phase) * 0.05;
  const flap = Math.sin(phase * 2) * 0.16;
  for (const side of sides) {
    painter.limb(
      [{ x: side * 0.2, y: 1.18 + hover }, { x: side * 0.62, y: 1.62 + flap }, { x: side * 0.97, y: 1.42 + flap * 1.6 }],
      0.05, 0.11, { tone: 0.42 },
    );
    painter.limb(
      [{ x: side * 0.2, y: 1.05 + hover }, { x: side * 0.6, y: 1.2 - flap }, { x: side * 0.86, y: 0.98 - flap }],
      0.04, 0.08, { tone: 0.34 },
    );
    // Faux, repliées en marche et tendues à l'attaque.
    painter.limb(
      [
        { x: side * 0.3, y: 0.95 + hover },
        { x: side * (0.64 - bite * 0.1), y: 0.78 + bite * 0.3 },
        { x: side * (0.34 - bite * 0.16), y: 0.36 + bite * 0.12 },
      ],
      0.075, 0.02, { tone: 0.95 },
    );
  }
  // Le dard : une flèche qui pointe vers rien.
  painter.limb([{ x: 0, y: 0.66 + hover }, { x: 0.05 * Math.sin(phase), y: 0.3 }], 0.07, 0.05, { tone: 0.8 });
  painter.each((x, y) => {
    const tipX = 0.05 * Math.sin(phase);
    const rise = (y - 0.06) / 0.28;
    if (rise < 0 || rise > 1 || Math.abs(x - tipX) > rise * 0.2) return null;
    return { tone: x < tipX ? 1 : 0.55, material: materials.body };
  });
  painter.ring(0, 0.95 + hover, 0.3, 0.115, {
    pattern: (x, y) => (Math.floor((Math.atan2(y, x) / Math.PI) * 6 + 12) % 2 === 0 ? 1 : 0.6),
  });
  painter.ellipse(0, 1.5 + hover, 0.33, 0.27);
  for (const side of sides) {
    painter.limb(
      [{ x: side * 0.12, y: 1.7 + hover }, { x: side * 0.24, y: 1.88 + hover }, { x: side * 0.42, y: 1.94 + hover }],
      0.03, 0.02, { tone: 0.8 },
    );
    painter.flat(side * 0.15, 1.53 + hover, 0.125, 0.14, 1, white);
    painter.flat(side * 0.15, 1.53 + hover, 0.075, 0.09, 0);
    painter.limb(
      [{ x: side * 0.12, y: 1.32 + hover }, { x: side * (0.2 + bite * 0.08), y: 1.18 + hover }, { x: side * (0.03 + bite * 0.12), y: 1.08 + hover }],
      0.05, 0.015, { material: white, tone: 0.95 },
    );
  }
};

/** Un mille-pattes dressé : la même fonction empilée sur elle-même, avec un œil par appel. */
const drawStackOverflow: Drawing = (painter, phase, bite) => {
  const segments = 6;
  for (let level = 0; level < segments; level += 1) {
    const rise = level / (segments - 1);
    const width = 0.52 - rise * 0.2;
    const x = Math.sin(phase + level * 1.05) * (0.05 + rise * 0.09);
    const y = 0.24 + level * 0.235;
    for (const side of sides) {
      const step = Math.sin(phase * 1 + level * 1.6 + (side > 0 ? Math.PI : 0)) * 0.08;
      painter.limb(
        [
          { x: x + side * width * 0.8, y },
          { x: x + side * (width + 0.2), y: y + 0.1 + step },
          { x: x + side * (width + 0.3), y: Math.max(0.03, y - 0.16 + step) },
        ],
        0.06, 0.02, { tone: 0.75 },
      );
    }
    painter.ellipse(x, y, width, 0.185, { tone: 0.72 + rise * 0.28, pattern: (_, localY) => (localY < -0.35 ? 0.55 : 1) });
    if (level < segments - 1) drawEye(painter, x, y + 0.02, 0.062, Math.sin(phase), 0);
  }
  const headX = Math.sin(phase + segments * 1.05) * 0.14;
  const headY = 1.62 - bite * 0.06;
  painter.ellipse(headX, headY, 0.4, 0.27);
  painter.flat(headX, headY - 0.11, 0.25, 0.075 + bite * 0.07, 0);
  drawFangs(painter, headX, headY - 0.045, 0.42, 5, 0.1 + bite * 0.05);
  for (const side of sides) {
    drawEye(painter, headX + side * 0.18, headY + 0.09, 0.085, -side * 0.25, -0.15);
    painter.limb(
      [{ x: headX + side * 0.2, y: headY + 0.2 }, { x: headX + side * 0.38, y: headY + 0.34 }],
      0.05, 0.015, { tone: 0.9 },
    );
  }
  drawEye(painter, headX, headY + 0.17, 0.06);
};

/** Une tique gorgée d'octets jamais libérés, qui goutte et n'en finit pas de gonfler. */
const drawMemoryLeak: Drawing = (painter, phase, bite) => {
  const swell = 1 + Math.sin(phase) * 0.025;
  for (const side of sides) {
    [0.3, 0.58, 0.82].forEach((spread, index) => {
      const step = Math.sin(phase + index * 2 + (side > 0 ? Math.PI : 0)) * 0.05;
      painter.limb(
        [{ x: side * spread * 0.7, y: 0.42 }, { x: side * (spread + 0.12), y: 0.4 + step }, { x: side * (spread + 0.1), y: 0.03 + Math.max(0, step) }],
        0.085, 0.035, { tone: 0.65 },
      );
    });
  }
  painter.ellipse(0, 0.98, 0.84 * swell, 0.8 / swell, {
    pattern: (x, y) => 0.82 + 0.18 * Math.sin(x * 7 + Math.sin(y * 5) * 1.6),
  });
  const bulges = [[-0.52, 1.36, 0.2], [0.46, 1.5, 0.17], [0.62, 0.98, 0.2], [-0.66, 0.86, 0.15], [0.02, 1.68, 0.14]] as const;
  bulges.forEach(([x, y, radius], index) => {
    const pulse = radius * (1 + Math.sin(phase + index * 1.9) * 0.12);
    painter.ellipse(x, y, pulse, pulse, { tone: 1 });
  });
  // Les gouttes tombent du corps et repartent d'en haut à chaque boucle.
  [-0.5, 0.18, 0.55].forEach((x, index) => {
    const fall = ((phase / (Math.PI * 2) + index * 0.37) % 1) * 0.3;
    painter.limb([{ x, y: 0.42 }, { x, y: 0.36 - fall * 0.5 }], 0.05, 0.03, { tone: 0.9 });
    painter.ellipse(x, 0.33 - fall, 0.05, 0.065, { tone: 1 });
  });
  painter.flat(0, 0.78, 0.44, 0.13 + bite * 0.12, 0);
  drawFangs(painter, 0, 0.88 + bite * 0.08, 0.76, 7, 0.12 + bite * 0.05);
  const eyes = [[-0.3, 1.2, 0.12], [0.24, 1.24, 0.15], [-0.02, 1.42, 0.08], [-0.52, 1.08, 0.06], [0.53, 1.18, 0.07], [0.02, 1.1, 0.05]] as const;
  eyes.forEach(([x, y, radius], index) => {
    drawEye(painter, x, y, radius, Math.sin(phase + index) * 0.35, Math.cos(phase + index) * 0.25);
  });
};

/** Une araignée coupée en deux : ses moitiés ne sont jamais d'accord sur l'endroit où elles se trouvent. */
const drawConcurrentModification: Drawing = (painter, phase, bite) => {
  for (const side of sides) {
    [0, 1, 2, 3].forEach((index) => {
      const step = Math.sin(phase + index * Math.PI * 0.5 + (side > 0 ? 0.8 : 0)) * 0.09;
      const reach = 0.62 + index * 0.1;
      const lift = bite * (index === 3 ? 0.35 : 0);
      painter.limb(
        [
          { x: side * 0.25, y: 0.78 + index * 0.08 },
          { x: side * reach * 0.86, y: 1.12 + index * 0.17 + step + lift },
          { x: side * Math.min(0.95, reach + 0.12), y: 0.04 + index * 0.13 + Math.max(0, step) + lift * 2 },
        ],
        0.075, 0.022, { tone: 0.62 + index * 0.1 },
      );
    });
  }
  painter.ellipse(0, 1.12, 0.52, 0.44, { pattern: (x, y) => (Math.abs(Math.sin(y * 9 + x * x * 3)) > 0.3 ? 1 : 0.5) });
  painter.ellipse(0, 0.74, 0.38, 0.31);
  painter.flat(0, 0.6, 0.2, 0.05 + bite * 0.08, 0);
  for (const side of sides) {
    painter.limb(
      [{ x: side * 0.12, y: 0.62 }, { x: side * (0.2 + bite * 0.08), y: 0.46 }, { x: side * 0.07, y: 0.34 }],
      0.06, 0.015, { material: white },
    );
    drawEye(painter, side * 0.17, 0.82, 0.095, -side * 0.2);
    drawEye(painter, side * 0.3, 0.95, 0.05);
    drawEye(painter, side * 0.09, 0.98, 0.045);
  }
  const drift = 0.1 + Math.sin(phase) * 0.05;
  painter.warp((x, y) => (Math.abs(x) < 0.03 ? null : { x: x - Math.sign(x) * 0.03, y: y + Math.sign(x) * drift }));
};

const drawings: Readonly<Record<Exclude<EnemyKind, 'budget'>, Drawing>> = {
  nullPointer: drawNullPointer,
  stackOverflow: drawStackOverflow,
  memoryLeak: drawMemoryLeak,
  concurrentModification: drawConcurrentModification,
};

function createModel(draw: Drawing): EnemyModel {
  const createFrame = (phase: number, bite: number): SpriteFrame => {
    const painter = createPainter(frameSize);
    draw(painter, phase, bite);
    return painter.finish();
  };
  return {
    walk: Array.from({ length: walkFrames }, (_, index) => createFrame((index / walkFrames) * Math.PI * 2, 0)),
    attack: createFrame(0, 1),
  };
}

export function createEnemyModels(): Readonly<Record<EnemyKind, EnemyModel>> {
  return {
    nullPointer: createModel(drawings.nullPointer),
    stackOverflow: createModel(drawings.stackOverflow),
    memoryLeak: createModel(drawings.memoryLeak),
    concurrentModification: createModel(drawings.concurrentModification),
    budget: createBudgetModel(),
  };
}
