import { display } from '../config/display';
import { lerp } from '../core/math';
import type { Player } from '../game/player';

export interface Camera {
  x: number;
  y: number;
  angle: number;
  /** Décalage de l'horizon, en rangées. Positif : l'image descend. */
  pitchRows: number;
}

/** Place la caméra entre les deux derniers pas de simulation. */
export function createCamera(player: Player, blend: number, isMotionReduced: boolean): Camera {
  const { previous } = player;
  const walked = lerp(previous.distanceWalked, player.distanceWalked, blend);
  const { heightRows, stepLength } = display.headBob;
  const speed = Math.min(1, Math.hypot(player.velocity.x, player.velocity.y) / 3);
  const bob = isMotionReduced ? 0 : Math.sin((walked / stepLength) * Math.PI * 2) * heightRows * speed;
  return {
    x: lerp(previous.position.x, player.position.x, blend),
    y: lerp(previous.position.y, player.position.y, blend),
    angle: lerp(previous.angle, player.angle, blend),
    pitchRows: bob,
  };
}
