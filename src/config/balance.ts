/** Toutes les valeurs d'équilibrage du jeu. Distances en cases, durées en secondes, angles en radians. */
export const balance = {
  simulation: {
    stepsPerSecond: 60,
    /** Au-delà, la simulation ralentit au lieu de rattraper son retard. */
    maxStepsPerFrame: 6,
  },
  player: {
    radius: 0.24,
    walkSpeed: 3.6,
    runSpeed: 5.4,
    /** Vitesse à laquelle la vitesse réelle rejoint la vitesse voulue (1/s). */
    acceleration: 14,
    friction: 11,
    keyboardTurnSpeed: 2.6,
    keyboardTurnAcceleration: 16,
    /** Radians par pixel de déplacement de la souris. */
    mouseSensitivity: 0.0022,
  },
} as const;
