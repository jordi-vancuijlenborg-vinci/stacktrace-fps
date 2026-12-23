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
      'Courir        Maj',
      'Pause         Échap',
      'Précision     P',
    ],
  },
  pause: {
    title: 'PAUSE',
    lines: ['Point d’arrêt atteint. Le bug, lui, continue.'],
    prompt: 'Clique ou appuie sur Entrée pour reprendre l’exécution',
  },
  precision: {
    label: 'Précision de l’image',
    key: 'P pour changer',
    names: { low: 'basse', normal: 'normale', high: 'fine', max: 'maximale' },
  },
} as const;
