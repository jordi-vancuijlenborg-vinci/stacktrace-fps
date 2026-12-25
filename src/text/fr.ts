import type { Career, Profile, RunSummary } from '../game/report';

function formatDuration(seconds: number): string {
  const rest = `${seconds % 60} s`;
  return seconds < 60 ? rest : `${Math.floor(seconds / 60)} min ${rest}`;
}

function countDocs({ docs, outdatedDocs }: Pick<RunSummary, 'docs' | 'outdatedDocs'>): string {
  if (docs === 0) return 'aucune lue, comme tout le monde';
  if (outdatedDocs === 0) return `${docs} lue${docs > 1 ? 's' : ''}, à jour. Suspect.`;
  return `${docs} lue${docs > 1 ? 's' : ''}, dont ${outdatedDocs} périmée${outdatedDocs > 1 ? 's' : ''}`;
}

/** Appréciation du tuteur, qui a croisé le stagiaire une fois à la machine à café. */
const appraisals: Readonly<Record<Profile, string>> = {
  stubborn: '« N’abandonne jamais. C’est bien le problème. »',
  trespasser: '« Ne lit pas les panneaux. Déjà intégré à l’équipe. »',
  historian: '« Efface les problèmes avec leurs preuves. Profil manager. »',
  sharpshooter: '« Vise juste. On lui refuse donc l’accès à la prod. »',
  archivist: '« Lit la documentation. Prévoir un accompagnement. »',
  sprinter: '« Trop rapide. Les autres commencent à poser des questions. »',
  forgettable: '« Personne ne se souvient de l’avoir recruté. »',
};

/** « 1 ou 2 », « 1, 2 ou 3 »… */
function listChoices(count: number): string {
  const numbers = Array.from({ length: count }, (_, index) => index + 1);
  return `${numbers.slice(0, -1).join(', ')} ou ${count}`;
}

/** Tous les textes affichés par le jeu. */
export const text = {
  title: 'STACKTRACE',
  level: {
    announce: (level: number, name: string) => `Niveau ${level} : ${name}`,
  },
  start: {
    pitch: [
      'Ticket n° 4217 : « un petit bug ».',
      'Priorité : basse. Échéance : hier. Assigné à : toi, le stagiaire.',
    ],
    prompt: 'Clique ou appuie sur Entrée pour cloner le dépôt',
    resume: 'Clique ou appuie sur Entrée pour reprendre au dernier commit',
    describeChoice: (level: number, name: string, count: number) =>
      `Niveau ${level} : ${name} (${listChoices(count)} pour choisir)`,
    controls: [
      'Se déplacer   ZQSD, WASD ou flèches haut et bas',
      'Regarder      souris ou flèches gauche et droite',
      'Tirer         clic ou Espace, armes : 1, 2, 3 ou molette',
      'Courir        Maj',
      'Pause         Échap',
      'Réglages      P : précision, M : son, R : recommencer',
    ],
  },
  /** Écran d'accueil d'un appareil sans souris. Lignes courtes : elles tiennent sur un téléphone. */
  touchOnly: {
    title: ['STACK', 'TRACE'],
    need: 'Il faut un clavier et une souris.',
    lines: ['Reviens depuis un ordinateur.', 'Le bug, lui, t’attendra.'],
  },
  pause: {
    title: 'PAUSE',
    lines: ['Point d’arrêt atteint. Le bug, lui, continue.'],
    prompt: 'Clique ou appuie sur Entrée pour reprendre l’exécution',
  },
  restart: {
    title: 'RESET',
    lines: (levelIndex: number): string[] => [
      'git reset --hard : tout ce qui n’est pas commité sera perdu.',
      levelIndex === 0 ? 'Rien n’est commité.' : 'Le niveau précédent est commité. Pas celui-ci.',
    ],
    prompt: 'Clique ou appuie sur Entrée pour continuer la partie',
    confirm: 'R encore une fois pour recommencer le niveau',
  },
  death: {
    title: 'CRASH',
    prompt: 'Clique ou appuie sur Entrée pour relancer le processus',
    /** Fausse stack trace : chaque appel raconte un moment de la partie. */
    trace: (summary: RunSummary, killer: string): string[] => [
      `Exception in thread "stagiaire" ${killer}`,
      `    at Stagiaire.survivre(${formatDuration(summary.seconds)})`,
      `    at Bugs.corriger(${summary.kills} sur ${summary.kills + summary.openBugs})`,
      ...(summary.consoleLogs > 0
        ? [`    at ConsoleLog.oublierEnProduction(${summary.consoleLogs} fois, ${summary.accuracy} % utiles)`]
        : []),
      ...(summary.tryCatches > 0
        ? [`    at TryCatch.avalerSansRegarder(${summary.tryCatches} exception${summary.tryCatches > 1 ? 's' : ''})`]
        : []),
      ...(summary.reverts > 0 ? [`    at GitRevert.effacerLesTraces(${summary.reverted} bug${summary.reverted > 1 ? 's' : ''})`] : []),
      `    at Documentation.lire(${countDocs(summary)})`,
      ...(summary.trapsTouched > 0
        ? [`    at MurNePasToucher.toucherQuandMeme(${summary.trapsTouched} fois)`]
        : []),
      'Caused by: UnPetitBugException: « ça devrait prendre cinq minutes »',
    ],
  },
  finish: {
    title: 'LGTM',
    /** Un texte par niveau, dans l'ordre. */
    levels: [
      {
        subtitle: 'Merge request approuvée en 4 secondes. Personne ne l’a lue.',
        next: 'Niveau 2 débloqué : le monolithe Java 8. En développement depuis 2009.',
        prompt: 'Clique ou appuie sur Entrée pour descendre d’un étage',
      },
      {
        subtitle: 'Le build passe. Personne ne sait pourquoi, alors personne n’y touche.',
        next: 'Niveau 3 débloqué : la cave de 1998. Le petit bug est tout au fond.',
        prompt: 'Clique ou appuie sur Entrée pour descendre d’un étage',
      },
    ],
    report: (summary: RunSummary): string[] => [
      `Durée           ${formatDuration(summary.seconds)}, pour une estimation de 5 minutes`,
      `Bugs corrigés   ${summary.kills}`,
      `Bugs laissés    ${
        summary.openBugs === 0 ? 'aucun, personne ne te croira' : `${summary.openBugs}, renommés « fonctionnalités »`
      }`,
      `Précision       ${summary.accuracy} %`,
      `Documentation   ${countDocs(summary)}`,
      `Murs touchés    ${summary.trapsTouched === 0 ? 'aucun, tu sais lire' : `${summary.trapsTouched}. C’était écrit dessus.`}`,
    ],
  },
  evaluation: {
    title: 'STAGE',
    subtitle: 'Évaluation de fin de stage, rédigée un vendredi à 17 h 58.',
    prompt: 'Clique ou appuie sur Entrée pour refaire un stage',
    lines: (career: Career, profile: Profile): string[] => [
      `Durée           ${formatDuration(career.seconds)}, pour une estimation de 5 minutes`,
      `Bugs corrigés   ${career.kills}${career.reverted > 0 ? `, dont ${career.reverted} en réécrivant l’historique` : ''}`,
      `Bugs laissés    ${career.openBugs === 0 ? 'aucun, c’est louche' : `${career.openBugs}, légués au prochain stagiaire`}`,
      `Précision       ${Math.round((career.hits / Math.max(1, career.shots)) * 100)} %`,
      `Documentation   ${countDocs(career)}`,
      `Consignes       ${
        career.trapsTouched === 0
          ? 'lues et respectées, une première'
          : `« ne pas toucher », touché ${career.trapsTouched} fois`
      }`,
      `Redémarrages    ${career.crashes === 0 ? 'aucun, une enquête est ouverte' : `${career.crashes}, mais ça marchait sur ta machine`}`,
      '',
      `Appréciation    ${appraisals[profile]}`,
      'Décision        embauche reportée : tu viens de supprimer le budget',
    ],
  },
  boss: {
    /** Un nom par version, dans l'ordre. */
    names: ['budget_FINAL_v7(2).xlsx', 'budget_FINAL_v7(3).xlsx', 'budget_FINAL_v8_DEF.xlsx'],
    opened: ['Fichier déjà ouvert par un autre utilisateur.', 'Il est ouvert depuis 1998.'],
    saved: (name: string) => `Enregistré sous ${name}`,
    closed: ['Le fichier est endommagé et ne peut pas être réparé.', 'Personne ne s’en servait. La sortie est ouverte.'],
  },
  cleared: ['Aucun bug connu. Ne dis surtout pas ça à voix haute.', 'La sortie n’a pas été testée, mais elle existe.'],
  star: {
    gauge: 'ÉTOILE',
    ammo: 'munitions : ton ego',
    announce: ['Quelqu’un a mis une étoile à ton dépôt.', 'Ton ego te rend intouchable.'],
  },
  walls: {
    door: ['SSH'],
    trap: ['// NE PAS', 'TOUCHER'],
    exit: ['SORTIE', '> LEGACY'],
  },
  hud: {
    health: 'VIE',
    armor: 'DOC',
    keys: (names: readonly string[]) => `CLÉS SSH : ${names.join(', ').toLowerCase()}`,
    weapons: { consoleLog: 'console.log()', tryCatch: 'try { } catch { }', gitRevert: 'git revert HEAD' },
    ammo: {
      consoleLog: () => 'munitions : infinies, hélas',
      tryCatch: (count: number) => `blocs try : ${count}`,
      gitRevert: (count: number) => (count === 0 ? 'retour en arrière...' : count === 1 ? 'une seule fois, choisis bien' : `${count} fois`),
    },
    bugs: (count: number) => `BUGS OUVERTS : ${count}`,
  },
  enemies: {
    nullPointer: 'NullPointerException',
    stackOverflow: 'StackOverflowError',
    memoryLeak: 'MemoryLeak',
    concurrentModification: 'ConcurrentModificationException',
    budget: 'budget_FINAL_v7(2).xlsx',
  },
  trapError: 'IllegalAccessError: // ne pas toucher',
  log: {
    thrown: (name: string) => `[levée]   ${name}`,
    fixed: (name: string) => `[corrigé] ${name}`,
    /** Un message par objet ramassé : quantité gagnée, puis porte ouverte par la clé. */
    taken: {
      health: (amount: number, _lock: string) => `[café]    avalé d'un trait, +${amount} % de vie`,
      outdatedDoc: (amount: number, _lock: string) => `[doc]     périmée depuis 2014, +${amount} % d'armure`,
      freshDoc: (amount: number, _lock: string) => `[doc]     à jour ! Encadre-la. +${amount} % d'armure`,
      tryCatch: (amount: number, _lock: string) => `[git]     try/catch récupéré, avec ${amount} blocs try`,
      ammo: (amount: number, _lock: string) => `[git]     +${amount} blocs try`,
      gitRevert: (_amount: number, _lock: string) => '[git]     git revert récupéré : touche 3, une seule fois',
      star: (amount: number, _lock: string) => `[github]  ta première étoile ! Intouchable pendant ${amount} s`,
      key: (_amount: number, lock: string) => `[ssh]     clé « ${lock.toLowerCase()} » trouvée dans un dépôt public`,
    },
    starEnded: "[github]  étoile retirée : c'était un clic par erreur",
    ammoEmpty: '[catch]   plus aucun bloc try. Retour au console.log.',
    revertStarted: (count: number) =>
      `[git]     ${count} bug${count > 1 ? 's' : ''} annulé${count > 1 ? 's' : ''}. L'auteur n'a pas été prévenu.`,
    revertResisted: "[git]     conflit de fusion : le budget n'a perdu que des plumes",
    exitDenied: '[rh]      budget non clôturé : personne ne sort',
    revertRefused: '[git]     nothing to commit, working tree clean',
    doorOpened: (lock: string) => `[ssh]     connecté à ${lock.toLowerCase()}`,
    doorDenied: (lock: string) => `[ssh]     ${lock.toLowerCase()} : Permission denied (publickey)`,
    trapTouched: "[prod]    C'était écrit dessus.",
    split: '[récursion] StackOverflowError appelle StackOverflowError',
  },
  /** Ce qui s'affiche là où un tir touche. */
  impacts: {
    consoleLog: [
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
    tryCatch: [
      'catch (e) {}',
      '// TODO',
      'ignorée',
      'avalée',
      'e.printStackTrace()',
      'finally',
      'ça ira',
      '// jamais atteint',
    ],
  },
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
