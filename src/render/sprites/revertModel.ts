import { rasterizeText } from '../pixelFont';
import { createPainter, materials, type SpriteFrame } from './painter';
import type { WeaponModel } from './weaponModel';

const frameSize = 128;
const { white } = materials;
const metal = { material: white } as const;
/** Flèche de retour en arrière, gravée sur la boîte. */
const arrow = ['0010000000', '0110000000', '1111111110', '0110000011', '0010000011', '0000000011', '0000111110'];

/** `git revert` : un détonateur à poignée. On appuie, et tout redevient comme avant. */
function createFrame(isPressed: boolean): SpriteFrame {
  const painter = createPainter(frameSize);
  const handle = isPressed ? 1.12 : 1.5;

  // Tige et poignée, qui s'enfoncent dans la boîte.
  painter.box(0, 0.95, 0.13, 0.12, handle - 0.93, { ...metal, tone: 0.55 });
  painter.box(0, handle, 0.6, 0.55, 0.24, { ...metal, tone: 0.8 });
  painter.box(0, 0.92, 0.24, 0.2, 0.15, { ...metal, tone: 0.95 });

  // Boîte, avec sa plaque gravée et deux bornes.
  painter.box(0, 0.22, 0.66, 0.58, 0.74, { ...metal, tone: 0.72 });
  painter.box(0, 0.36, 0.56, 0.52, 0.44, { ...metal, tone: 0 });
  for (const side of [-1, 1]) painter.ellipse(side * 0.44, 0.96, 0.07, 0.08, { ...metal, tone: 1 });
  const plate = isPressed ? rasterizeText('OUPS') : arrow;
  const pixel = isPressed ? 0.064 : 0.056;
  const left = (-(plate[0]?.length ?? 0) * pixel) / 2;
  const top = 0.58 + (plate.length * pixel) / 2;
  painter.each((x, y) => {
    const isLit = plate[Math.floor((top - y) / pixel)]?.[Math.floor((x - left) / pixel)] === '1';
    return isLit ? { tone: 1, material: white } : null;
  });

  // Une main tient la boîte, l'autre appuie.
  painter.limb([{ x: -1.1, y: -0.3 }, { x: -0.72, y: 0.3 }], 0.34, 0.24, { ...metal, tone: 0.4 });
  painter.ellipse(-0.62, 0.42, 0.19, 0.23, { ...metal, tone: 0.92 });
  [0.54, 0.42, 0.3].forEach((y) => {
    painter.limb([{ x: -0.62, y }, { x: -0.42, y: y + 0.02 }], 0.065, 0.055, { ...metal, tone: 1 });
  });
  painter.limb([{ x: 1.15, y: 0.2 }, { x: 0.62, y: handle - 0.02 }], 0.34, 0.2, { ...metal, tone: 0.4 });
  painter.ellipse(0.42, handle + 0.17, 0.22, 0.17, { ...metal, tone: 0.92 });
  [0.52, 0.4, 0.28, 0.16].forEach((x) => {
    painter.limb([{ x, y: handle + 0.24 }, { x: x - 0.02, y: handle + 0.02 }], 0.068, 0.056, { ...metal, tone: 1 });
  });
  return painter.finish();
}

export function createRevertModel(): WeaponModel {
  return { idle: createFrame(false), firing: createFrame(true) };
}
