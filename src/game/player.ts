import { balance } from '../config/balance';
import type { Controls } from '../core/input';
import { approach, type Vector } from '../core/math';
import { moveWithCollisions } from '../world/collision';
import type { Grid, Level } from '../world/grid';
import type { Loadout } from './loadout';

export interface Player {
  health: number;
  armor: number;
  position: Vector;
  velocity: Vector;
  /** Direction du regard. 0 : est, π/2 : sud. */
  angle: number;
  turnVelocity: number;
  /** Distance réellement parcourue, utilisée pour le balancement de la caméra. */
  distanceWalked: number;
  /** État au pas précédent, pour interpoler l'affichage. */
  previous: { position: Vector; angle: number; distanceWalked: number };
}

export function createPlayer(start: Level['start'], { armor, health }: Loadout): Player {
  const position = { ...start.position };
  return {
    health,
    armor,
    position,
    velocity: { x: 0, y: 0 },
    angle: start.angle,
    turnVelocity: 0,
    distanceWalked: 0,
    previous: { position: { ...position }, angle: start.angle, distanceWalked: 0 },
  };
}

export function stepPlayer(player: Player, controls: Controls, grid: Grid, seconds: number): void {
  const tuning = balance.player;
  player.previous = {
    position: player.position,
    angle: player.angle,
    distanceWalked: player.distanceWalked,
  };

  player.turnVelocity = approach(
    player.turnVelocity,
    controls.turn * tuning.keyboardTurnSpeed,
    tuning.keyboardTurnAcceleration,
    seconds,
  );
  player.angle += player.turnVelocity * seconds + controls.mouseDeltaX * tuning.mouseSensitivity;

  // En diagonale, la vitesse reste la même qu'en ligne droite.
  const length = Math.max(1, Math.hypot(controls.forward, controls.strafe));
  const speed = (controls.run ? tuning.runSpeed : tuning.walkSpeed) / length;
  const cos = Math.cos(player.angle);
  const sin = Math.sin(player.angle);
  const targetX = (cos * controls.forward - sin * controls.strafe) * speed;
  const targetY = (sin * controls.forward + cos * controls.strafe) * speed;
  const isMoving = controls.forward !== 0 || controls.strafe !== 0;
  const rate = isMoving ? tuning.acceleration : tuning.friction;
  const velocityX = approach(player.velocity.x, targetX, rate, seconds);
  const velocityY = approach(player.velocity.y, targetY, rate, seconds);

  const from = player.position;
  player.position = moveWithCollisions(
    grid,
    from,
    velocityX * seconds,
    velocityY * seconds,
    tuning.radius,
  );
  // La vitesse retenue est celle du trajet réel : un mur de face arrête net.
  player.velocity = {
    x: (player.position.x - from.x) / seconds,
    y: (player.position.y - from.y) / seconds,
  };
  player.distanceWalked += Math.hypot(player.position.x - from.x, player.position.y - from.y);
}
