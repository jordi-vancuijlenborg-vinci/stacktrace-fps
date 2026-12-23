import { display } from '../config/display';
import { lerp } from '../core/math';
import type { Player } from '../game/player';

export interface Camera {
  x: number;
  y: number;
  angle: number;
  /** Décalage de l'horizon, en fraction de la hauteur d'écran. Positif : l'image descend. */
  pitch: number;
}

/** Position dans le balancement de la marche, en radians, et son intensité de 0 à 1. */
export function getStride(player: Player, blend: number): { phase: number; strength: number } {
  const walked = lerp(player.previous.distanceWalked, player.distanceWalked, blend);
  return {
    phase: (walked / display.headBob.stepLength) * Math.PI * 2,
    strength: Math.min(1, Math.hypot(player.velocity.x, player.velocity.y) / 3),
  };
}

/** Place la caméra entre les deux derniers pas de simulation. */
export function createCamera(player: Player, blend: number, isMotionReduced: boolean): Camera {
  const { previous } = player;
  const stride = getStride(player, blend);
  return {
    x: lerp(previous.position.x, player.position.x, blend),
    y: lerp(previous.position.y, player.position.y, blend),
    angle: lerp(previous.angle, player.angle, blend),
    pitch: isMotionReduced ? 0 : Math.sin(stride.phase) * stride.strength * display.headBob.height,
  };
}

/** Passage du monde à l'écran, pour une grille de caractères donnée. */
export interface Projection {
  readonly columns: number;
  readonly rows: number;
  readonly cos: number;
  readonly sin: number;
  readonly camera: Camera;
  /** Hauteur en rangées, et largeur en colonnes, d'un objet d'une case à une case de distance. */
  readonly unitRows: number;
  readonly unitColumns: number;
  readonly horizon: number;
}

export function createProjection(
  camera: Camera,
  columns: number,
  rows: number,
  cellAspect: number,
): Projection {
  const unitRows = rows * display.wallScale;
  return {
    columns,
    rows,
    cos: Math.cos(camera.angle),
    sin: Math.sin(camera.angle),
    camera,
    unitRows,
    unitColumns: unitRows * cellAspect,
    horizon: rows * (0.5 + camera.pitch),
  };
}

export interface ScreenPoint {
  /** Distance le long du regard. Négative ou nulle : derrière la caméra. */
  depth: number;
  column: number;
  row: number;
}

/** `height` va de 0 (sol) à 1 (plafond). */
export function projectPoint(projection: Projection, x: number, y: number, height: number): ScreenPoint {
  const { camera, cos, sin } = projection;
  const gapX = x - camera.x;
  const gapY = y - camera.y;
  const depth = gapX * cos + gapY * sin;
  const side = gapY * cos - gapX * sin;
  const scale = 1 / Math.max(0.05, depth);
  return {
    depth,
    column: projection.columns / 2 + side * scale * projection.unitColumns,
    row: projection.horizon + (0.5 - height) * scale * projection.unitRows,
  };
}
