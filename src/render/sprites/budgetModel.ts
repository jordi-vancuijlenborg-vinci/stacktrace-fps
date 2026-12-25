import { rasterizeText } from '../pixelFont';
import type { EnemyModel } from './enemyModels';
import { createPainter, materials, type SpriteFrame } from './painter';

const frameSize = 128;
const walkFrames = 6;
const { white } = materials;
const sides = [-1, 1] as const;

/** Un classeur Excel vivant : quadrillage, coin corné, histogrammes en guise de griffes. */
function createFrame(phase: number, bite: number): SpriteFrame {
  const painter = createPainter(frameSize);
  const hover = Math.sin(phase) * 0.03;
  const bottom = 0.3 + hover;

  // Pieds courts, puis bras terminés par trois barres d'histogramme.
  for (const side of sides) {
    const step = Math.sin(phase + (side > 0 ? Math.PI : 0)) * 0.05;
    painter.limb([{ x: side * 0.3, y: bottom + 0.1 }, { x: side * 0.36, y: 0.08 + Math.max(0, step) }], 0.11, 0.09, { tone: 0.6 });
    const handY = 0.92 + hover - step + bite * 0.3;
    painter.limb(
      [{ x: side * 0.5, y: 1.15 + hover }, { x: side * 0.8, y: 0.8 + hover + bite * 0.12 }, { x: side * 0.8, y: handY }],
      0.1, 0.08, { tone: 0.65 },
    );
    [0.24, 0.4, 0.32].forEach((height, index) => {
      const x = side * (0.68 + index * 0.115);
      painter.box(x, handY, 0.052, 0.052, height * (1 + bite * 0.35) + Math.sin(phase + index * 2) * 0.04, { tone: 1 });
    });
  }

  // La feuille : colonnes et rangées, avec les en-têtes plus clairs.
  const left = -0.6;
  const width = 1.2;
  const height = 1.42;
  const fold = 0.27;
  painter.each((x, y) => {
    const across = (x - left) / width;
    const down = (bottom + height - y) / height;
    if (across < 0 || across > 1 || down < 0 || down > 1) return null;
    const cornerX = (1 - across) * width;
    const cornerY = down * height;
    // Le coin supérieur droit est corné.
    if (cornerX + cornerY < fold) return null;
    if (cornerX < fold && cornerY < fold) return { tone: 1, material: materials.body };
    const column = across * 6;
    const row = down * 9;
    const isLine = column % 1 < 0.09 || row % 1 < 0.13 || across > 0.985 || down > 0.985;
    if (isLine) return { tone: 0.08, material: materials.body };
    const isHeader = row < 1 || column < 1;
    const shade = 1 - across * 0.3 - down * 0.15;
    return { tone: (isHeader ? 1 : 0.62) * shade, material: materials.body };
  });
  // Onglets, sous la feuille.
  [-0.4, -0.12, 0.16].forEach((x, index) => {
    painter.box(x, bottom - 0.12, 0.09, 0.125, 0.13, { tone: index === 0 ? 1 : 0.5 });
  });

  // Regard de quelqu'un qui n'a pas été consulté.
  for (const side of sides) {
    const x = side * 0.25;
    const y = 1.3 + hover;
    painter.flat(x, y, 0.19, 0.17, 0);
    painter.flat(x, y, 0.15, 0.13, 1, white);
    painter.flat(x - side * 0.03 + Math.sin(phase) * 0.03, y - 0.02, 0.055, 0.075, 0);
    painter.limb([{ x: side * 0.46, y: y + 0.24 }, { x: side * 0.06, y: y + 0.09 }], 0.06, 0.045, { tone: 0.05 });
    painter.limb([{ x: side * 0.46, y: y + 0.28 }, { x: side * 0.07, y: y + 0.13 }], 0.035, 0.03, { material: white });
  }
  // Une bouche dont chaque dent est une cellule.
  const gape = 0.13 + bite * 0.2;
  const mouthY = 0.86 + hover;
  painter.each((x, y) => (Math.abs(x) < 0.44 && Math.abs(y - mouthY) < gape ? { tone: 0, material: materials.body } : null));
  for (let tooth = 0; tooth < 6; tooth += 1) {
    const x = (tooth - 2.5) * 0.14;
    const length = (0.13 + (tooth % 2) * 0.05) * (1 + bite * 0.35);
    painter.box(x, mouthY + gape - length, 0.05, 0.066, length, { material: white });
    if (tooth % 2 === 0) painter.box(x + 0.07, mouthY - gape, 0.066, 0.05, 0.12 * (1 + bite * 0.35), { material: white, tone: 0.9 });
  }
  // Courbe des dépenses, au sommet.
  painter.limb(
    [{ x: -0.55, y: 1.74 + hover }, { x: -0.3, y: 1.86 + hover }, { x: -0.1, y: 1.77 + hover }, { x: 0.3, y: 1.96 + hover }],
    0.03, 0.035, { material: white },
  );
  return painter.finish(2);
}

export function createBudgetModel(): EnemyModel {
  return {
    walk: Array.from({ length: walkFrames }, (_, index) => createFrame((index / walkFrames) * Math.PI * 2, 0)),
    attack: createFrame(0, 1),
  };
}

/** Message d'erreur lancé par le boss, en lettres flottantes. */
export function createErrorModel(content: string): SpriteFrame {
  const painter = createPainter(64);
  const rows = rasterizeText(content);
  const pixel = 1.86 / (rows[0]?.length ?? 1);
  // Les lettres sont étirées en hauteur, pour rester lisibles de loin.
  const pixelHeight = pixel * 1.7;
  painter.each((x, y) => {
    const row = Math.floor((1 - y) / pixelHeight + rows.length / 2);
    const isLit = rows[row]?.[Math.floor((x + 0.93) / pixel)] === '1';
    return isLit ? { tone: 1, material: materials.body } : null;
  });
  return painter.finish(3);
}
