import { describe, expect, it } from 'vitest';
import { createFixedStepper } from '../src/core/fixedStep';

function countSteps(frames: readonly number[], maxSteps = 6): number {
  let steps = 0;
  const stepper = createFixedStepper(1 / 60, maxSteps, () => (steps += 1));
  for (const frame of frames) stepper.advance(frame);
  return steps;
}

describe('createFixedStepper', () => {
  it('simule autant de pas par seconde à 30, 60 et 144 images par seconde', () => {
    for (const framesPerSecond of [30, 60, 144]) {
      const frames = Array.from({ length: framesPerSecond }, () => 1 / framesPerSecond);
      expect(Math.abs(countSteps(frames) - 60)).toBeLessThanOrEqual(1);
    }
  });

  it('ne rattrape pas un long gel', () => {
    expect(countSteps([10], 6)).toBe(6);
    expect(countSteps([10, 1 / 60], 6)).toBeLessThanOrEqual(8);
  });

  it('renvoie une fraction de pas entre 0 et 1', () => {
    const stepper = createFixedStepper(1 / 60, 6, () => undefined);
    expect(stepper.advance(1 / 120)).toBeCloseTo(0.5);
    expect(stepper.advance(5)).toBeLessThanOrEqual(1);
  });
});
