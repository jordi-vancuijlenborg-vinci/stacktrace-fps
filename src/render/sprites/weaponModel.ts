import { rasterizeText } from '../pixelFont';
import { createPainter, materials, type SpriteFrame } from './painter';

export interface WeaponModel {
  readonly idle: SpriteFrame;
  readonly firing: SpriteFrame;
}

const frameSize = 128;
const { white } = materials;

/** `console.log` : un terminal de poche monté sur une crosse, vu depuis l'épaule du joueur. */
function createFrame(isFiring: boolean): SpriteFrame {
  const painter = createPainter(frameSize);
  const metal = { material: white } as const;

  if (isFiring) {
    painter.each((x, y) => {
      const gapY = y - 1.66;
      const distance = Math.hypot(x, gapY);
      const ray = Math.abs(Math.cos(Math.atan2(gapY, x) * 4 + 0.4)) ** 5;
      const reach = 0.15 + ray * 0.19;
      return distance > reach ? null : { tone: 1.2 - (distance / reach) * 0.5, material: white };
    });
  }

  // Canon, en perspective : il s'étrécit vers le haut, donc vers l'avant.
  painter.box(0, 1.14, 0.21, 0.15, 0.44, { ...metal, tone: 0.42 });
  painter.flat(0, 1.53, 0.09, 0.035, isFiring ? 1 : 0, white);
  painter.box(0, 1.54, 0.05, 0.045, 0.13, { ...metal, tone: 0.95 });

  // Culasse, avec ses rainures, et deux crans de mire.
  painter.box(0, 0.58, 0.5, 0.38, 0.68, {
    ...metal,
    tone: 0.56,
    pattern: (x, y) => (Math.abs(x) > 0.78 && Math.floor((y + 1) * 7) % 2 === 0 ? 0.35 : 1),
  });
  for (const side of [-1, 1]) painter.box(side * 0.27, 1.23, 0.075, 0.065, 0.14, { ...metal, tone: 0.95 });

  // L'écran arrière affiche une invite de commande.
  painter.box(0, 0.68, 0.38, 0.33, 0.5, { ...metal, tone: 0.9 });
  painter.box(0, 0.73, 0.33, 0.29, 0.4, { ...metal, tone: 0 });
  const prompt = rasterizeText(isFiring ? '!!!' : '>_');
  const pixel = 0.064;
  const left = (-(prompt[0]?.length ?? 0) * pixel) / 2;
  painter.each((x, y) => {
    const isLit = prompt[Math.floor((1.09 - y) / pixel)]?.[Math.floor((x - left) / pixel)] === '1';
    return isLit ? { tone: 1, material: white } : null;
  });

  // Crosse tenue à deux mains, manches de sweat à capuche comprises.
  painter.box(0, -0.1, 0.24, 0.24, 0.72, { ...metal, tone: 0.3 });
  for (const side of [-1, 1]) {
    painter.limb([{ x: side * 1.05, y: -0.35 }, { x: side * 0.55, y: 0.1 }], 0.34, 0.27, { ...metal, tone: 0.4 });
    painter.ellipse(side * 0.4, 0.27, 0.27, 0.29, { ...metal, tone: 0.92 });
    painter.limb([{ x: side * 0.42, y: 0.42 }, { x: side * 0.27, y: 0.63 }], 0.12, 0.085, { ...metal, tone: 1 });
  }
  [0.38, 0.22, 0.06].forEach((y) => {
    painter.limb([{ x: 0.3, y: y + 0.03 }, { x: -0.24, y }], 0.1, 0.085, { ...metal, tone: 0.96 });
  });
  return painter.finish();
}

export function createWeaponModel(): WeaponModel {
  return { idle: createFrame(false), firing: createFrame(true) };
}
