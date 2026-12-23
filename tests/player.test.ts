import { describe, expect, it } from 'vitest';
import { balance } from '../src/config/balance';
import type { Controls } from '../src/core/input';
import { createGame, stepGame } from '../src/game/simulation';
import { createTestLevel } from './helpers';

const idle: Controls = { forward: 0, strafe: 0, turn: 0, run: false, mouseDeltaX: 0 };
const step = 1 / balance.simulation.stepsPerSecond;
const corridor = createTestLevel('####################', '#>.................#', '####################');
const room = createTestLevel(
  '############',
  ...Array.from({ length: 5 }, () => '#..........#'),
  '#....>.....#',
  ...Array.from({ length: 5 }, () => '#..........#'),
  '############',
);

function runGame(level: typeof corridor, controls: Partial<Controls>, seconds: number) {
  const state = createGame(level);
  for (let time = 0; time < seconds; time += step) stepGame(state, { ...idle, ...controls }, step);
  return state.player;
}

describe('déplacement du joueur', () => {
  it('avance dans la direction du regard, à la vitesse de marche', () => {
    const player = runGame(corridor, { forward: 1 }, 2);
    expect(Math.hypot(player.velocity.x, player.velocity.y)).toBeCloseTo(balance.player.walkSpeed, 2);
    expect(player.position.y).toBeCloseTo(1.5);
  });

  it("ne va pas plus vite en diagonale qu'en ligne droite", () => {
    const player = runGame(room, { forward: 1, strafe: 1 }, 0.6);
    const speed = Math.hypot(player.velocity.x, player.velocity.y);
    expect(speed).toBeLessThanOrEqual(balance.player.walkSpeed + 1e-6);
    expect(speed).toBeGreaterThan(balance.player.walkSpeed * 0.95);
  });

  it('fait un pas de côté vers la droite, au sud quand on regarde l’est', () => {
    const player = runGame(room, { strafe: 1 }, 0.4);
    expect(player.position.y).toBeGreaterThan(6.6);
    expect(player.position.x).toBeCloseTo(5.5);
  });

  it('tourne à droite avec la souris', () => {
    const state = createGame(room);
    stepGame(state, { ...idle, mouseDeltaX: 100 }, step);
    expect(state.player.angle).toBeCloseTo(100 * balance.player.mouseSensitivity);
  });

  it("perd sa vitesse contre un mur et cesse d'avancer", () => {
    const player = runGame(corridor, { forward: 1, run: true }, 8);
    expect(player.position.x).toBeCloseTo(19 - balance.player.radius);
    expect(player.velocity.x).toBeCloseTo(0);
  });
});
