import { createPainter, materials, type SpriteFrame } from './painter';

const frameSize = 64;
/** La croix se ressemble tous les demi-tours : 16 images suffisent pour π radians. */
const spinFrames = 16;
const armLength = 0.82;
const armWidth = 0.29;
const depth = 0.26;
const boxes = [
  { x: armLength, y: armWidth },
  { x: armWidth, y: armLength },
] as const;

interface Surface {
  distance: number;
  tone: number;
}

/** Cherche où un regard perpendiculaire à l'image touche un pavé tourné de `angle` autour de la verticale. */
function hitBox(x: number, y: number, box: { x: number; y: number }, cos: number, sin: number): Surface | null {
  if (Math.abs(y) > box.y) return null;
  // Repère du pavé : le regard y avance selon (-sin, cos).
  const crossings = (origin: number, direction: number, half: number): [number, number] => {
    if (Math.abs(direction) < 1e-6) return Math.abs(origin) > half ? [Infinity, -Infinity] : [-Infinity, Infinity];
    const first = (-half - origin) / direction;
    const second = (half - origin) / direction;
    return [Math.min(first, second), Math.max(first, second)];
  };
  const [sideIn, sideOut] = crossings(x * cos, -sin, box.x);
  const [frontIn, frontOut] = crossings(x * sin, cos, depth);
  const distance = Math.max(sideIn, frontIn);
  if (distance > Math.min(sideOut, frontOut)) return null;

  // Orientation de la face touchée, ramenée dans le repère de l'image.
  const isSide = sideIn > frontIn;
  const normalX = isSide ? Math.sign(sin) * cos : -Math.sign(cos) * sin;
  const facing = isSide ? Math.abs(sin) : Math.abs(cos);
  const lambert = Math.max(0, normalX * -0.42 + facing * 0.85);
  const isEdge = box.y - Math.abs(y) < 0.05;
  return { distance, tone: (0.3 + 0.75 * lambert) * (isEdge ? 0.7 : 1) };
}

function createHealthFrame(angle: number): SpriteFrame {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const painter = createPainter(frameSize);
  painter.each((x, y) => {
    let nearest: Surface | null = null;
    for (const box of boxes) {
      const surface = hitBox(x, y - 1, box, cos, sin);
      if (surface !== null && (nearest === null || surface.distance < nearest.distance)) nearest = surface;
    }
    return nearest === null ? null : { tone: nearest.tone, material: materials.body };
  });
  return painter.finish();
}

/** Une croix en volume, qui tourne sur elle-même. */
export function createHealthModel(): readonly SpriteFrame[] {
  return Array.from({ length: spinFrames }, (_, index) => createHealthFrame((index / spinFrames) * Math.PI));
}
