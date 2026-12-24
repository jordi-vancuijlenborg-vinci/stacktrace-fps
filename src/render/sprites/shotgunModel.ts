import { rasterizeText } from '../pixelFont';
import { createPainter, materials, type SpriteFrame } from './painter';
import type { WeaponModel } from './weaponModel';

const frameSize = 128;
const { white } = materials;
const metal = { material: white } as const;

/** `try/catch` : deux canons, un pour essayer, un pour avaler l'erreur. */
function createFrame(isFiring: boolean): SpriteFrame {
  const painter = createPainter(frameSize);

  if (isFiring) {
    painter.each((x, y) => {
      const gapY = y - 1.6;
      const distance = Math.hypot(x * 0.8, gapY);
      const ray = Math.abs(Math.cos(Math.atan2(gapY, x) * 5 + 0.3)) ** 3;
      const reach = 0.24 + ray * 0.2;
      return distance > reach ? null : { tone: 1.2 - (distance / reach) * 0.5, material: white };
    });
  }

  // Canons côte à côte, qui s'étrécissent vers l'avant.
  for (const side of [-1, 1]) {
    painter.box(side * 0.155, 0.75, 0.185, 0.13, 0.8, { ...metal, tone: 0.78 });
    painter.ellipse(side * 0.14, 1.54, 0.135, 0.085, { ...metal, tone: 0.95 });
    painter.flat(side * 0.14, 1.54, 0.085, 0.05, isFiring ? 1 : 0, white);
  }
  painter.box(0, 0.8, 0.035, 0.025, 0.76, { ...metal, tone: 0.95 });

  // Garde-main strié, puis culasse avec sa plaque gravée.
  painter.box(0, 0.86, 0.43, 0.38, 0.26, {
    ...metal,
    tone: 0.8,
    pattern: (x) => (Math.floor((x + 1) * 8) % 2 === 0 ? 0.45 : 1),
  });
  painter.box(0, 0.3, 0.46, 0.4, 0.58, { ...metal, tone: 0.75 });
  painter.box(0, 0.4, 0.4, 0.36, 0.38, { ...metal, tone: 0 });
  const plate = rasterizeText(isFiring ? 'CATCH' : 'TRY');
  const pixel = isFiring ? 0.034 : 0.054;
  const left = (-(plate[0]?.length ?? 0) * pixel) / 2;
  const top = 0.59 + (plate.length * pixel) / 2;
  painter.each((x, y) => {
    const isLit = plate[Math.floor((top - y) / pixel)]?.[Math.floor((x - left) / pixel)] === '1';
    return isLit ? { tone: 1, material: white } : null;
  });

  // Une main sous les canons, l'autre à la crosse.
  painter.box(0.02, -0.2, 0.2, 0.26, 0.52, { ...metal, tone: 0.32 });
  painter.limb([{ x: -1.1, y: 0.05 }, { x: -0.62, y: 0.72 }], 0.33, 0.22, { ...metal, tone: 0.4 });
  painter.ellipse(-0.46, 0.93, 0.2, 0.19, { ...metal, tone: 0.92 });
  [1.03, 0.93, 0.83].forEach((y) => {
    painter.limb([{ x: -0.46, y }, { x: -0.26, y: y + 0.03 }], 0.065, 0.055, { ...metal, tone: 1 });
  });
  painter.limb([{ x: 1.1, y: -0.4 }, { x: 0.52, y: 0.02 }], 0.34, 0.26, { ...metal, tone: 0.4 });
  painter.ellipse(0.34, 0.17, 0.25, 0.24, { ...metal, tone: 0.92 });
  [0.27, 0.13].forEach((y) => {
    painter.limb([{ x: 0.28, y: y + 0.03 }, { x: -0.18, y }], 0.095, 0.08, { ...metal, tone: 0.96 });
  });
  return painter.finish();
}

export function createShotgunModel(): WeaponModel {
  return { idle: createFrame(false), firing: createFrame(true) };
}
