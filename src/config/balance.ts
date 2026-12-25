/** Toutes les valeurs d'équilibrage du jeu. Distances en cases, durées en secondes, angles en radians. */
export const balance = {
  simulation: {
    stepsPerSecond: 60,
    /** Au-delà, la simulation ralentit au lieu de rattraper son retard. */
    maxStepsPerFrame: 6,
  },
  player: {
    health: 100,
    /** Vie minimale au début d'un niveau, même si le précédent s'est mal fini. */
    minStartHealth: 60,
    maxArmor: 100,
    /** Part des dégâts absorbée par l'armure, tant qu'il en reste. */
    armorAbsorption: 0.5,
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
  weapons: {
    /** Temps pour changer d'arme. */
    switchSeconds: 0.25,
    consoleLog: {
      /** Projectiles par tir, et écart maximal de chaque côté de la visée. */
      pellets: 1,
      spread: 0,
      /** Dégâts de chaque projectile. */
      damage: 10,
      /** Temps entre deux tirs. */
      interval: 0.26,
      range: 40,
      /** Au-delà de `fullDamageWithin`, les dégâts baissent jusqu'à `farDamageShare` à portée maximale. */
      fullDamageWithin: 40,
      farDamageShare: 1,
      /** Marge ajoutée au rayon des ennemis : pardonne une visée approximative. */
      aimAssist: 0.07,
      /** Distance, en cases à parcourir, à laquelle un tir réveille les ennemis. */
      noise: 7,
      knockback: 2.6,
    },
    tryCatch: {
      pellets: 8,
      spread: 0.17,
      damage: 9,
      interval: 0.85,
      range: 9,
      fullDamageWithin: 2.5,
      farDamageShare: 0.2,
      aimAssist: 0.02,
      noise: 11,
      knockback: 7,
      startAmmo: 6,
      ammoPerBox: 4,
      maxAmmo: 24,
    },
    gitRevert: {
      /** Vitesse de la vague, en cases par seconde. */
      waveSpeed: 15,
      /** Temps avant de réessayer quand il n'y a rien à annuler. */
      refusalSeconds: 0.8,
    },
  },
  /** Étoile : invincibilité et tir automatique, sans dépenser de munitions. */
  star: {
    seconds: 20,
    /** L'effet clignote pendant les dernières secondes. */
    warningSeconds: 3,
    /** Cadence de tir, multipliée par ce nombre. */
    fireRate: 2.2,
    /** Durée d'une note de la musique. */
    beatSeconds: 0.125,
  },
  /** Erreurs lancées par le boss. */
  projectiles: { speed: 5, radius: 0.15, damage: 9 },
  walls: {
    /** `reach` : distance de réaction, à partir du corps du joueur. */
    doors: { reach: 0.45, openSeconds: 0.5, denialInterval: 2.5 },
    traps: { reach: 0.05, damage: 12, interval: 1.2, push: 5, noise: 12 },
    exit: { reach: 0.1 },
  },
  pickups: {
    reach: 0.6,
    /** Armure donnée par la documentation, selon son âge. */
    docs: { outdatedDoc: 10, freshDoc: 60 },
    health: {
      amount: 25,
      /** Part d'un soin gagnée à chaque bug corrigé. Un soin tombe à chaque total de 1. */
      dropProgress: {
        nullPointer: 0.15,
        stackOverflow: 0.05,
        memoryLeak: 0.4,
        concurrentModification: 0.3,
        budget: 0,
      },
    },
  },
  enemies: {
    /** `size` : hauteur en cases. `reach` : distance d'attaque au-delà du contact. */
    common: { sightRange: 10, reach: 0.3, maxBodyRadius: 0.42, knockbackDecay: 9 },
    nullPointer: {
      health: 20,
      speed: 2.3,
      chargeSpeed: 4.3,
      damage: 9,
      attackInterval: 0.8,
      radius: 0.28,
      size: 0.9,
      /** Entièrement visible en deçà de `visibleWithin`, presque invisible au-delà de `hiddenBeyond`. */
      visibleWithin: 2.8,
      hiddenBeyond: 6.5,
      minVisibility: 0.1,
    },
    stackOverflow: {
      health: 40,
      speed: 1.9,
      damage: 8,
      attackInterval: 0.9,
      radius: 0.34,
      size: 0.95,
      maxGeneration: 2,
      childScale: 0.74,
      childSpeedBonus: 0.25,
    },
    memoryLeak: {
      health: 50,
      speed: 0.85,
      damage: 12,
      attackInterval: 1.1,
      radius: 0.3,
      size: 0.55,
      scalePerSecond: 0.014,
      maxScale: 1.75,
      healthPerSecond: 1,
      maxHealth: 130,
    },
    concurrentModification: {
      health: 30,
      speed: 1.8,
      damage: 10,
      attackInterval: 0.9,
      radius: 0.34,
      size: 0.8,
      teleportInterval: 1.6,
    },
    /** Le boss final. `damage` et `attackInterval` ne valent qu'au contact. */
    budget: {
      health: 1200,
      speed: 1.9,
      damage: 16,
      attackInterval: 1,
      radius: 0.6,
      size: 1.4,
      keepDistance: 4.5,
      /** Parts de vie sous lesquelles il s'enregistre sous un nouveau nom. */
      phases: [0.66, 0.33],
      phaseSpeedBonus: 0.25,
      /** Répit au réveil et à chaque nouvelle version. */
      pauseSeconds: 1.2,
      /** Temps entre deux salves, pour chaque version. */
      salvoIntervals: [1.7, 1.45, 1.25],
      fanSpread: 0.2,
      ringCount: 12,
      spiral: { seconds: 2, interval: 0.1, arms: 2, turnSpeed: 2.4 },
      /** Part de sa vie que lui retire un `git revert`. */
      revertShare: 0.2,
      beatSeconds: 0.15,
    },
  },
} as const;
