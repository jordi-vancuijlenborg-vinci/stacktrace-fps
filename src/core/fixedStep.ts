export interface FixedStepper {
  /** Avance de `elapsed` secondes et renvoie la fraction de pas restante, entre 0 et 1. */
  advance(elapsed: number): number;
  reset(): void;
}

/** Découpe un temps variable en pas de simulation constants. */
export function createFixedStepper(
  stepSeconds: number,
  maxSteps: number,
  onStep: (stepSeconds: number) => void,
): FixedStepper {
  let accumulated = 0;
  return {
    advance(elapsed) {
      accumulated += Math.max(0, elapsed);
      let steps = 0;
      // La tolérance évite de perdre un pas à cause des arrondis.
      while (accumulated >= stepSeconds - 1e-9 && steps < maxSteps) {
        onStep(stepSeconds);
        accumulated -= stepSeconds;
        steps += 1;
      }
      if (steps === maxSteps) accumulated = Math.min(accumulated, stepSeconds * 0.999);
      accumulated = Math.max(0, accumulated);
      return Math.min(1, accumulated / stepSeconds);
    },
    reset() {
      accumulated = 0;
    },
  };
}
