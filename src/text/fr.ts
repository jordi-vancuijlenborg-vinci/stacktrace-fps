/** Tous les textes affichés par le jeu. */
export const text = {
  title: 'STACKTRACE',
  start: {
    pitch: [
      'Ticket n° 4217 : « un petit bug ».',
      'Priorité : basse. Échéance : hier. Assigné à : toi, le stagiaire.',
    ],
    prompt: 'Clique ou appuie sur Entrée pour cloner le dépôt',
    controls: [
      'Se déplacer   ZQSD, WASD ou flèches haut et bas',
      'Regarder      souris ou flèches gauche et droite',
      'Tirer         clic ou Espace',
      'Courir        Maj',
      'Pause         Échap',
      'Réglages      P : précision, M : son, R : recommencer',
    ],
  },
  pause: {
    title: 'PAUSE',
    lines: ['Point d’arrêt atteint. Le bug, lui, continue.'],
    prompt: 'Clique ou appuie sur Entrée pour reprendre l’exécution',
  },
  death: {
    title: 'CRASH',
    prompt: 'Clique ou appuie sur Entrée pour relancer le processus',
    trace: (killer: string) => [
      `Exception in thread "stagiaire" ${killer}`,
      '    at Stagiaire.corrigerUnPetitBug(Ticket4217.java:1)',
      '    at Microservice.appelerUnMicroservice(Microservice.java:404)',
      '    at Equipe.direQueCaMarchaitHier(Standup.java:9)',
    ],
    stats: (kills: number, shots: number, accuracy: number) =>
      `Bugs corrigés : ${kills}   console.log laissés dans le code : ${shots}   utiles : ${accuracy} %`,
  },
  cleared: ['Aucun bug connu. Ne dis surtout pas ça à voix haute.', 'R pour tous les réintroduire'],
  hud: {
    health: 'VIE',
    weapon: 'console.log()',
    ammo: 'munitions : infinies, hélas',
    bugs: (count: number) => `BUGS OUVERTS : ${count}`,
  },
  enemies: {
    nullPointer: 'NullPointerException',
    stackOverflow: 'StackOverflowError',
    memoryLeak: 'MemoryLeak',
    concurrentModification: 'ConcurrentModificationException',
  },
  log: {
    thrown: (name: string) => `[levée]   ${name}`,
    fixed: (name: string) => `[corrigé] ${name}`,
    healed: (amount: number) => `[café]    avalé d'un trait, +${amount} % de vie`,
    split: '[récursion] StackOverflowError appelle StackOverflowError',
  },
  /** Ce qu'affiche `console.log` là où il touche. */
  consoleOutputs: [
    'ici',
    'ici 2',
    'ICI !!!',
    'undefined',
    'NaN',
    'null',
    '[object Object]',
    'test',
    'coucou',
    'ça passe ici',
    'pourquoi',
    'à supprimer',
  ],
  sound: {
    mute: 'Couper le son',
    unmute: 'Remettre le son',
    volume: 'Volume',
    describe: (volume: number) => (volume === 0 ? 'Son coupé' : `Son : ${volume} %`),
  },
  precision: {
    label: 'Précision de l’image',
    key: 'P pour changer',
    names: { low: 'basse', normal: 'normale', high: 'fine', max: 'maximale' },
  },
} as const;
